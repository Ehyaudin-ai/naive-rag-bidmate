import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { CloudUpload, FileText, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

export default function FileUpload() {
  const [dragActive, setDragActive] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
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
    onSuccess: (data, file) => {
      queryClient.invalidateQueries({ queryKey: ['/api/documents'] });
      toast({
        title: "Success",
        description: `${file.name} uploaded successfully`,
      });
      setUploadingFiles(prev => prev.filter(name => name !== file.name));
    },
    onError: (error, file) => {
      toast({
        title: "Upload Failed",
        description: error.message || `Failed to upload ${file.name}`,
        variant: "destructive",
      });
      setUploadingFiles(prev => prev.filter(name => name !== file.name));
    },
  });

  const handleFiles = (files: FileList | null) => {
    if (!files) return;

    const validFiles = Array.from(files).filter(file => {
      const validTypes = ['.pdf', '.txt', '.doc', '.docx'];
      const extension = '.' + file.name.split('.').pop()?.toLowerCase();
      const isValid = validTypes.includes(extension) && file.size <= 10 * 1024 * 1024; // 10MB limit
      
      if (!isValid) {
        toast({
          title: "Invalid File",
          description: `${file.name} is not a supported file type or exceeds 10MB limit`,
          variant: "destructive",
        });
      }
      
      return isValid;
    });

    validFiles.forEach(file => {
      setUploadingFiles(prev => [...prev, file.name]);
      uploadMutation.mutate(file);
    });
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-3">
      <div
        className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer ${
          dragActive 
            ? 'border-primary bg-primary/5' 
            : 'border-border hover:border-primary/50'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={handleFileSelect}
        data-testid="file-upload-zone"
      >
        <CloudUpload className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground mb-2">
          Drop PDF or text files here
        </p>
        <Button
          variant="link"
          className="text-sm p-0 h-auto"
          data-testid="button-browse-files"
        >
          or browse files
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept=".pdf,.txt,.doc,.docx"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          data-testid="input-file-hidden"
        />
      </div>

      {/* Upload progress */}
      {uploadingFiles.length > 0 && (
        <div className="space-y-2">
          {uploadingFiles.map(fileName => (
            <div
              key={fileName}
              className="flex items-center space-x-3 p-2 bg-muted/30 rounded-md"
              data-testid={`upload-progress-${fileName}`}
            >
              <FileText className="h-4 w-4 text-muted-foreground animate-pulse" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground truncate">{fileName}</p>
                <p className="text-xs text-muted-foreground">Uploading...</p>
              </div>
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
