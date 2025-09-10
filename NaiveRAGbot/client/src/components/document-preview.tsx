import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { X, FileText, ChevronLeft, ChevronRight } from "lucide-react";
import { type Document } from "@shared/schema";

interface DocumentPreviewProps {
  documentId: string | null;
  onClose: () => void;
}

export default function DocumentPreview({ documentId, onClose }: DocumentPreviewProps) {
  const { data: document, isLoading } = useQuery({
    queryKey: ['/api/documents', documentId],
    enabled: !!documentId,
  });

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['/api/documents', documentId, 'summary'],
    enabled: !!documentId,
  });

  if (!documentId) {
    return (
      <div className="w-96 bg-card border-l border-border flex-col hidden lg:flex">
        <div className="flex items-center justify-center flex-1 p-8 text-center">
          <div>
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground mb-2">No document selected</p>
            <p className="text-xs text-muted-foreground">
              Click on a document from the sidebar to preview
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-96 bg-card border-l border-border flex-col hidden lg:flex">
      {/* Preview Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <h2 className="text-sm font-medium text-foreground">Document Preview</h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          data-testid="button-close-preview"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Document Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : document ? (
          <>
            {/* Document Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center space-x-2">
                  <FileText className="h-4 w-4" />
                  <span className="truncate">{document.name}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2">
                <div className="text-xs text-muted-foreground">
                  <p>Size: {(document.size / 1024).toFixed(1)} KB</p>
                  <p>Type: {document.type.toUpperCase()}</p>
                  <p>Chunks: {document.chunks || 0}</p>
                  <p>Status: {document.processed ? 'Processed' : 'Processing'}</p>
                </div>
              </CardContent>
            </Card>

            {/* Document Summary */}
            {summaryLoading ? (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Summary</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-2">
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-5/6" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                </CardContent>
              </Card>
            ) : summary?.summary ? (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Summary</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="text-xs text-foreground whitespace-pre-wrap">
                    {summary.summary}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {/* Document Content Preview */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Content Preview</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-xs text-foreground whitespace-pre-wrap max-h-96 overflow-y-auto bg-muted/30 p-3 rounded">
                  {document.content.substring(0, 2000)}
                  {document.content.length > 2000 && '...'}
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="text-center py-8">
            <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Document not found</p>
          </div>
        )}
      </div>

      {/* Preview Controls */}
      {document && (
        <div className="border-t border-border p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2"
              disabled
              data-testid="button-previous-page"
            >
              <ChevronLeft className="h-3 w-3 mr-1" />
              Previous
            </Button>
            <span>Document View</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2"
              disabled
              data-testid="button-next-page"
            >
              Next
              <ChevronRight className="h-3 w-3 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
