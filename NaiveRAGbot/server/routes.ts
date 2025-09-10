import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { embeddingService } from "./services/embeddings";
import { retrievalService } from "./services/retrieval";
import { langchainService } from "./services/langchain";
import { chatRequestSchema } from "@shared/schema";
import multer from "multer";
import path from "path";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.pdf', '.txt', '.doc', '.docx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, TXT, DOC, and DOCX files are allowed'));
    }
  },
});

// Text chunking utility
function chunkText(text: string, chunkSize: number = 500, overlap: number = 100): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  
  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const chunk = words.slice(i, i + chunkSize).join(' ');
    if (chunk.trim()) {
      chunks.push(chunk.trim());
    }
  }
  
  return chunks;
}

// Simple text extraction (for demo - in production use proper PDF parsing)
function extractTextFromBuffer(buffer: Buffer, filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  
  if (ext === '.txt') {
    return buffer.toString('utf-8');
  } else if (ext === '.pdf') {
    // For demo purposes, return placeholder text
    // In production, use pdf-parse or similar library
    return `[PDF Content Extracted from ${filename}]\n\nThis is a placeholder for PDF text extraction. In a production environment, this would contain the actual parsed PDF content with proper text extraction using libraries like pdf-parse or pdf2pic.\n\nKey sections would include:\n- Project Overview\n- Technical Requirements\n- Certification Requirements\n- Timeline and Deadlines\n- Bid Submission Process\n- Evaluation Criteria`;
  } else {
    // For DOC/DOCX files, return placeholder
    return `[Document Content Extracted from ${filename}]\n\nThis is a placeholder for document text extraction. In production, this would use libraries like mammoth for DOCX or other appropriate parsers for different document formats.`;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Get all documents
  app.get("/api/documents", async (req, res) => {
    try {
      const documents = await storage.getAllDocuments();
      res.json(documents);
    } catch (error) {
      console.error('Error fetching documents:', error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  // Upload and process document
  app.post("/api/documents", upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const { originalname, buffer, size } = req.file;
      
      // Extract text content
      const content = extractTextFromBuffer(buffer, originalname);
      
      // Create document record
      const document = await storage.createDocument({
        name: originalname,
        content,
        size,
        type: path.extname(originalname).toLowerCase(),
      });

      // Process document in background (chunk and embed)
      processDocumentAsync(document.id, content);
      
      res.json(document);
    } catch (error) {
      console.error('Error uploading document:', error);
      res.status(500).json({ message: "Failed to upload document" });
    }
  });

  // Delete document
  app.delete("/api/documents/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteDocument(id);
      
      if (!deleted) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting document:', error);
      res.status(500).json({ message: "Failed to delete document" });
    }
  });

  // Get chat messages
  app.get("/api/messages", async (req, res) => {
    try {
      const messages = await storage.getAllMessages();
      res.json(messages);
    } catch (error) {
      console.error('Error fetching messages:', error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Send chat message
  app.post("/api/chat", async (req, res) => {
    try {
      const validatedData = chatRequestSchema.parse(req.body);
      const { message, retrievalMode, topK } = validatedData;

      // Store user message
      await storage.createMessage({
        content: message,
        role: 'user',
        sources: null,
      });

      // Retrieve relevant chunks
      const retrievedSources = await retrievalService.retrieve(
        message, 
        retrievalMode as 'dense' | 'sparse' | 'hybrid', 
        topK
      );

      // Generate AI response
      const aiResponse = await langchainService.generateResponse(message, retrievedSources);

      // Store AI message
      await storage.createMessage({
        content: aiResponse.response,
        role: 'assistant',
        sources: aiResponse.sources,
      });

      res.json(aiResponse);
    } catch (error) {
      console.error('Error processing chat message:', error);
      res.status(500).json({ message: "Failed to process message" });
    }
  });

  // Clear chat history
  app.delete("/api/messages", async (req, res) => {
    try {
      await storage.clearMessages();
      res.json({ success: true });
    } catch (error) {
      console.error('Error clearing messages:', error);
      res.status(500).json({ message: "Failed to clear messages" });
    }
  });

  // Get document summary
  app.get("/api/documents/:id/summary", async (req, res) => {
    try {
      const { id } = req.params;
      const document = await storage.getDocument(id);
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const summary = await langchainService.summarizeDocument(document.content, document.name);
      res.json({ summary });
    } catch (error) {
      console.error('Error generating summary:', error);
      res.status(500).json({ message: "Failed to generate summary" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

// Background processing function
async function processDocumentAsync(documentId: string, content: string) {
  try {
    console.log(`Processing document ${documentId}...`);
    
    // Chunk the content
    const chunks = chunkText(content, 500, 100);
    
    // Generate embeddings for chunks
    const embeddings = await embeddingService.generateEmbeddings(chunks);
    
    // Store chunks with embeddings
    for (let i = 0; i < chunks.length; i++) {
      await storage.createChunk({
        documentId,
        content: chunks[i],
        embedding: embeddings[i],
        metadata: { chunkIndex: i },
        chunkIndex: i,
      });
    }
    
    // Update document as processed
    await storage.updateDocument(documentId, {
      processed: true,
      chunks: chunks.length,
    });
    
    console.log(`Document ${documentId} processed successfully with ${chunks.length} chunks`);
  } catch (error) {
    console.error(`Error processing document ${documentId}:`, error);
    // Mark as failed or handle error appropriately
  }
}
