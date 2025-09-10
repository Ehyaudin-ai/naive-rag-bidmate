import { storage } from "../storage";
import { embeddingService } from "./embeddings";
import { type Chunk } from "@shared/schema";
import { type RetrievalSource } from "./langchain";

export interface BM25Document {
  id: string;
  content: string;
  documentId: string;
  metadata: any;
}

export class BM25 {
  private documents: BM25Document[] = [];
  private idf: Map<string, number> = new Map();
  private avgDocLength: number = 0;
  private k1: number = 1.2;
  private b: number = 0.75;

  addDocuments(docs: BM25Document[]) {
    this.documents = docs;
    this.computeIDF();
    this.avgDocLength = this.documents.reduce((sum, doc) => sum + this.tokenize(doc.content).length, 0) / this.documents.length;
  }

  private tokenize(text: string): string[] {
    return text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(token => token.length > 0);
  }

  private computeIDF() {
    const termDocFreq = new Map<string, number>();
    
    this.documents.forEach(doc => {
      const tokens = new Set(this.tokenize(doc.content));
      tokens.forEach(token => {
        termDocFreq.set(token, (termDocFreq.get(token) || 0) + 1);
      });
    });

    termDocFreq.forEach((docFreq, term) => {
      this.idf.set(term, Math.log((this.documents.length - docFreq + 0.5) / (docFreq + 0.5)));
    });
  }

  search(query: string, topK: number = 5): { id: string; score: number }[] {
    const queryTokens = this.tokenize(query);
    const scores: { id: string; score: number }[] = [];

    this.documents.forEach(doc => {
      const docTokens = this.tokenize(doc.content);
      const docLength = docTokens.length;
      
      // Count term frequencies in document
      const termFreq = new Map<string, number>();
      docTokens.forEach(token => {
        termFreq.set(token, (termFreq.get(token) || 0) + 1);
      });

      let score = 0;
      queryTokens.forEach(queryToken => {
        const tf = termFreq.get(queryToken) || 0;
        const idf = this.idf.get(queryToken) || 0;
        
        const numerator = idf * tf * (this.k1 + 1);
        const denominator = tf + this.k1 * (1 - this.b + this.b * (docLength / this.avgDocLength));
        
        score += numerator / denominator;
      });

      scores.push({ id: doc.id, score });
    });

    return scores
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}

export class RetrievalService {
  private bm25: BM25;

  constructor() {
    this.bm25 = new BM25();
  }

  async initializeBM25() {
    const chunks = await storage.getAllChunks();
    const bm25Docs: BM25Document[] = chunks.map(chunk => ({
      id: chunk.id,
      content: chunk.content,
      documentId: chunk.documentId,
      metadata: chunk.metadata,
    }));
    
    this.bm25.addDocuments(bm25Docs);
  }

  async denseRetrieval(query: string, topK: number = 5): Promise<RetrievalSource[]> {
    try {
      // Generate query embedding
      const queryEmbedding = await embeddingService.generateEmbedding(query);
      
      // Get all chunks with embeddings
      const chunks = await storage.getAllChunks();
      const chunksWithEmbeddings = chunks.filter(chunk => chunk.embedding);

      // Calculate similarities
      const similarities = chunksWithEmbeddings.map(chunk => {
        const chunkEmbedding = chunk.embedding as number[];
        const similarity = embeddingService.cosineSimilarity(queryEmbedding, chunkEmbedding);
        return { chunk, similarity };
      });

      // Sort by similarity and take top K
      const topResults = similarities
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, topK);

      // Convert to RetrievalSource format
      const sources: RetrievalSource[] = [];
      for (const { chunk, similarity } of topResults) {
        const document = await storage.getDocument(chunk.documentId);
        if (document) {
          sources.push({
            document: document.name,
            page: chunk.metadata?.page || `Chunk ${chunk.chunkIndex + 1}`,
            similarity,
            content: chunk.content,
          });
        }
      }

      return sources;
    } catch (error) {
      console.error('Error in dense retrieval:', error);
      return [];
    }
  }

  async sparseRetrieval(query: string, topK: number = 5): Promise<RetrievalSource[]> {
    try {
      await this.initializeBM25(); // Ensure BM25 is initialized
      const bm25Results = this.bm25.search(query, topK);
      
      const sources: RetrievalSource[] = [];
      for (const result of bm25Results) {
        const chunk = (await storage.getAllChunks()).find(c => c.id === result.id);
        if (chunk) {
          const document = await storage.getDocument(chunk.documentId);
          if (document) {
            // Normalize BM25 score to 0-1 range for consistency
            const normalizedScore = Math.min(result.score / 10, 1); 
            sources.push({
              document: document.name,
              page: chunk.metadata?.page || `Chunk ${chunk.chunkIndex + 1}`,
              similarity: normalizedScore,
              content: chunk.content,
            });
          }
        }
      }

      return sources;
    } catch (error) {
      console.error('Error in sparse retrieval:', error);
      return [];
    }
  }

  async hybridRetrieval(query: string, topK: number = 5): Promise<RetrievalSource[]> {
    try {
      // Get results from both methods
      const denseResults = await this.denseRetrieval(query, Math.ceil(topK * 1.5));
      const sparseResults = await this.sparseRetrieval(query, Math.ceil(topK * 1.5));

      // Combine and deduplicate results
      const combinedResults = new Map<string, RetrievalSource>();

      // Add dense results with weight
      denseResults.forEach(result => {
        const key = `${result.document}-${result.page}`;
        combinedResults.set(key, {
          ...result,
          similarity: result.similarity * 0.7, // Weight dense similarity
        });
      });

      // Add sparse results with weight, combining scores if already exists
      sparseResults.forEach(result => {
        const key = `${result.document}-${result.page}`;
        const existing = combinedResults.get(key);
        if (existing) {
          // Combine scores
          combinedResults.set(key, {
            ...existing,
            similarity: existing.similarity + (result.similarity * 0.3), // Weight sparse similarity
          });
        } else {
          combinedResults.set(key, {
            ...result,
            similarity: result.similarity * 0.3,
          });
        }
      });

      // Sort by combined score and return top K
      return Array.from(combinedResults.values())
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, topK);
    } catch (error) {
      console.error('Error in hybrid retrieval:', error);
      return [];
    }
  }

  async retrieve(query: string, mode: 'dense' | 'sparse' | 'hybrid' = 'hybrid', topK: number = 5): Promise<RetrievalSource[]> {
    switch (mode) {
      case 'dense':
        return this.denseRetrieval(query, topK);
      case 'sparse':
      case 'bm25':
        return this.sparseRetrieval(query, topK);
      case 'hybrid':
      default:
        return this.hybridRetrieval(query, topK);
    }
  }
}

export const retrievalService = new RetrievalService();
