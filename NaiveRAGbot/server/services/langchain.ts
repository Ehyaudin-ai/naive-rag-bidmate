import OpenAI from "openai";
import { PromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { type ChatResponse } from "@shared/schema";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "sk-default-key"
});

const CONSTRUCTION_TENDER_PROMPT = PromptTemplate.fromTemplate(`
You are BidMate AI, an expert construction tender analysis assistant. Your role is to help construction firms understand and respond to tender documents.

CONTEXT DOCUMENTS:
{context}

USER QUESTION:
{question}

INSTRUCTIONS:
1. Answer based ONLY on the provided context documents
2. If the answer is not found in the context, say "I don't have enough information in the provided documents to answer that question."
3. Focus on construction-specific requirements like certifications, safety standards, project timelines, technical specifications, and compliance requirements
4. Provide specific details and reference relevant sections when possible
5. Format your response clearly with bullet points or numbered lists when appropriate
6. Be professional and precise in your language

RESPONSE:
`);

export interface RetrievalSource {
  document: string;
  page?: string;
  similarity: number;
  content: string;
}

export class LangChainService {
  private chain: RunnableSequence;

  constructor() {
    this.chain = RunnableSequence.from([
      CONSTRUCTION_TENDER_PROMPT,
      async (input) => {
        const response = await openai.chat.completions.create({
          model: "gpt-5", // the newest OpenAI model is "gpt-5" which was released August 7, 2025
          messages: [{ role: "user", content: input }],
          temperature: 0.1, // Low temperature for consistent, factual responses
          max_tokens: 1000,
        });
        return response.choices[0].message.content || "";
      },
      new StringOutputParser(),
    ]);
  }

  async generateResponse(
    question: string, 
    retrievedChunks: RetrievalSource[]
  ): Promise<ChatResponse> {
    try {
      // Format context from retrieved chunks
      const context = retrievedChunks
        .map((chunk, index) => `
Document: ${chunk.document}
${chunk.page ? `Page: ${chunk.page}` : ''}
Relevance: ${(chunk.similarity * 100).toFixed(1)}%

Content:
${chunk.content}

---`)
        .join('\n');

      const response = await this.chain.invoke({
        context,
        question,
      });

      return {
        response: response.trim(),
        sources: retrievedChunks.map(chunk => ({
          document: chunk.document,
          page: chunk.page,
          similarity: chunk.similarity,
          content: chunk.content.substring(0, 200) + '...', // Truncate for UI
        })),
      };
    } catch (error) {
      console.error('Error generating response:', error);
      throw new Error('Failed to generate AI response. Please try again.');
    }
  }

  async summarizeDocument(content: string, documentName: string): Promise<string> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-5", // the newest OpenAI model is "gpt-5" which was released August 7, 2025
        messages: [{
          role: "user",
          content: `Summarize this construction tender document in 5 bullet points, focusing on key requirements, deadlines, and specifications:

Document: ${documentName}

Content:
${content.substring(0, 4000)} // Limit content to avoid token limits

Provide a concise summary highlighting:
- Project scope and objectives
- Key requirements and qualifications
- Important deadlines
- Technical specifications
- Compliance and certification requirements`
        }],
        temperature: 0.2,
        max_tokens: 500,
      });

      return response.choices[0].message.content || "Unable to generate summary.";
    } catch (error) {
      console.error('Error summarizing document:', error);
      return "Error generating document summary.";
    }
  }
}

export const langchainService = new LangChainService();
