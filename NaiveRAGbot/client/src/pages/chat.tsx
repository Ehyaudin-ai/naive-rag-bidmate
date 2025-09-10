import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import Sidebar from "@/components/sidebar";
import ChatInterface from "@/components/chat-interface";
import DocumentPreview from "@/components/document-preview";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";

export default function ChatPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Get documents count for header
  const { data: documents = [] } = useQuery({
    queryKey: ['/api/documents'],
  });

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setSidebarOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleDocumentSelect = (documentId: string) => {
    setSelectedDocument(documentId);
    setPreviewOpen(true);
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <div className={`
        w-80 bg-card border-r border-border flex flex-col transition-all duration-300 ease-in-out
        lg:relative lg:translate-x-0 absolute inset-y-0 left-0 z-50 transform
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <Sidebar 
          onClose={() => setSidebarOpen(false)}
          onDocumentSelect={handleDocumentSelect}
        />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="bg-card border-b border-border px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="sm"
                className="lg:hidden"
                onClick={() => setSidebarOpen(true)}
                data-testid="button-toggle-sidebar"
              >
                <Menu className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-xl font-semibold text-foreground">
                  Construction Tender Assistant
                </h1>
                <p className="text-sm text-muted-foreground">
                  Ask questions about your tender documents
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              {/* Status indicator */}
              <div className="flex items-center space-x-2 px-3 py-1 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-full">
                <div className="w-2 h-2 bg-green-500 rounded-full" />
                <span className="text-xs font-medium text-green-700 dark:text-green-400">
                  {documents.length} docs indexed
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Chat interface */}
        <ChatInterface />
      </div>

      {/* Document preview panel */}
      {previewOpen && (
        <DocumentPreview
          documentId={selectedDocument}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}
