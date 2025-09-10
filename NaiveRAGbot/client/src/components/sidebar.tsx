import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import FileUpload from "./file-upload";
import { X, FileText, File, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { type Document } from "@shared/schema";

interface SidebarProps {
  onClose: () => void;
  onDocumentSelect: (documentId: string) => void;
}

export default function Sidebar({ onClose, onDocumentSelect }: SidebarProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [retrievalMode, setRetrievalMode] = useState<string>("hybrid");
  const [topK, setTopK] = useState<number[]>([5]);

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ['/api/documents'],
  });

  const deleteDocumentMutation = useMutation({
    mutationFn: async (documentId: string) => {
      await apiRequest('DELETE', `/api/documents/${documentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/documents'] });
      toast({
        title: "Success",
        description: "Document deleted successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete document",
        variant: "destructive",
      });
    },
  });

  const getFileIcon = (type: string) => {
    if (type === '.pdf') return <File className="h-4 w-4 text-red-500" />;
    return <FileText className="h-4 w-4 text-blue-500" />;
  };

  const getStatusIcon = (doc: Document) => {
    if (!doc.processed) {
      return <Loader2 className="h-3 w-3 text-yellow-500 animate-spin" />;
    }
    return <CheckCircle className="h-3 w-3 text-green-500" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <>
      {/* Sidebar Header */}
      <div className="flex items-center justify-between p-6 border-b border-border">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-primary-foreground" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-lg font-semibold text-foreground">BidMate AI</h1>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="lg:hidden"
          onClick={onClose}
          data-testid="button-close-sidebar"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Upload Section */}
      <div className="p-6 border-b border-border">
        <h2 className="text-sm font-medium text-foreground mb-4">Upload Documents</h2>
        <FileUpload />
      </div>

      {/* Document List */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-foreground">Documents</h2>
            <span className="text-xs text-muted-foreground">
              {documents.length} files
            </span>
          </div>
          
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="h-16 bg-muted rounded-lg" />
                </div>
              ))}
            </div>
          ) : documents.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No documents uploaded</p>
            </div>
          ) : (
            <div className="space-y-3">
              {documents.map((doc: Document) => (
                <div
                  key={doc.id}
                  className="flex items-start space-x-3 p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors cursor-pointer group"
                  onClick={() => onDocumentSelect(doc.id)}
                  data-testid={`document-item-${doc.id}`}
                >
                  {getFileIcon(doc.type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {doc.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(doc.size)} • {doc.processed ? 'Processed' : 'Processing...'}
                    </p>
                    <div className="flex items-center mt-2 space-x-2">
                      {getStatusIcon(doc)}
                      <span className="text-xs text-muted-foreground">
                        {doc.processed ? `${doc.chunks} chunks indexed` : 'Chunking and indexing...'}
                      </span>
                    </div>
                    {!doc.processed && (
                      <div className="w-full bg-border rounded-full h-1 mt-2">
                        <div className="bg-yellow-500 h-1 rounded-full transition-all duration-300 animate-pulse" style={{ width: '65%' }} />
                      </div>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteDocumentMutation.mutate(doc.id);
                    }}
                    disabled={deleteDocumentMutation.isPending}
                    data-testid={`button-delete-${doc.id}`}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Configuration Panel */}
      <div className="p-6 border-t border-border">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground">
              Retrieval Mode
            </label>
            <Select value={retrievalMode} onValueChange={setRetrievalMode}>
              <SelectTrigger className="w-full mt-1" data-testid="select-retrieval-mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hybrid">Dense + BM25 Hybrid</SelectItem>
                <SelectItem value="dense">Dense Only</SelectItem>
                <SelectItem value="sparse">BM25 Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">
              Top-K Results
            </label>
            <Slider
              value={topK}
              onValueChange={setTopK}
              min={3}
              max={10}
              step={1}
              className="w-full mt-1"
              data-testid="slider-top-k"
            />
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>3</span>
              <span>{topK[0]}</span>
              <span>10</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
