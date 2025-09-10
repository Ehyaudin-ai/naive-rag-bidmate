import { type ChatRequest, type ChatResponse, type Document } from "@shared/schema";

export const api = {
  // Document operations
  async uploadDocument(file: File): Promise<Document> {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await fetch('/api/documents', {
      method: 'POST',
      body: formData,
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new Error(error || 'Upload failed');
    }
    
    return response.json();
  },

  async getDocuments(): Promise<Document[]> {
    const response = await fetch('/api/documents');
    if (!response.ok) throw new Error('Failed to fetch documents');
    return response.json();
  },

  async deleteDocument(id: string): Promise<void> {
    const response = await fetch(`/api/documents/${id}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Failed to delete document');
  },

  async getDocumentSummary(id: string): Promise<{ summary: string }> {
    const response = await fetch(`/api/documents/${id}/summary`);
    if (!response.ok) throw new Error('Failed to get summary');
    return response.json();
  },

  // Chat operations
  async sendMessage(request: ChatRequest): Promise<ChatResponse> {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new Error(error || 'Failed to send message');
    }
    
    return response.json();
  },

  async getMessages(): Promise<any[]> {
    const response = await fetch('/api/messages');
    if (!response.ok) throw new Error('Failed to fetch messages');
    return response.json();
  },

  async clearMessages(): Promise<void> {
    const response = await fetch('/api/messages', { method: 'DELETE' });
    if (!response.ok) throw new Error('Failed to clear messages');
  },
};
