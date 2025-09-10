import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Send, Paperclip, Copy, RotateCcw, ThumbsUp, Bot, User } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { type Message, type ChatResponse } from "@shared/schema";

export default function ChatInterface() {
  const [message, setMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['/api/messages'],
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (messageText: string): Promise<ChatResponse> => {
      const response = await apiRequest('POST', '/api/chat', {
        message: messageText,
        retrievalMode: 'hybrid',
        topK: 5,
      });
      return response.json();
    },
    onMutate: () => {
      setIsTyping(true);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
      setMessage("");
      setIsTyping(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send message",
        variant: "destructive",
      });
      setIsTyping(false);
    },
  });

  const clearMessagesMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', '/api/messages');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
      toast({
        title: "Success",
        description: "Chat history cleared",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to clear chat",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSend = () => {
    if (!message.trim() || sendMessageMutation.isPending) return;
    sendMessageMutation.mutate(message.trim());
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickQuestion = (question: string) => {
    setMessage(`Tell me about ${question} for this tender.`);
    textareaRef.current?.focus();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Response copied to clipboard",
    });
  };

  const formatSources = (sources: any[]) => {
    if (!sources || sources.length === 0) return null;
    
    return sources.map((source, index) => (
      <div key={index} className="flex items-center space-x-2 text-xs">
        <div className="w-1 h-1 bg-muted-foreground rounded-full" />
        <span className="text-muted-foreground">{source.document}</span>
        {source.page && (
          <>
            <span className="text-muted-foreground">•</span>
            <span className="text-primary cursor-pointer hover:underline">
              {source.page}
            </span>
          </>
        )}
        <span className="text-muted-foreground">•</span>
        <Badge variant="secondary" className="text-xs">
          {Math.round(source.similarity * 100)}% match
        </Badge>
      </div>
    ));
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6" data-testid="messages-container">
        {/* Welcome Message */}
        {messages.length === 0 && !isLoading && (
          <div className="flex items-start space-x-3 animate-in fade-in duration-300">
            <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="flex-1">
              <div className="bg-muted rounded-lg p-4">
                <p className="text-sm text-foreground mb-3">
                  Hello! I'm BidMate AI, your construction tender assistant. I can help you understand and analyze your tender documents. Try asking me about:
                </p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Required certifications and qualifications</li>
                  <li>• Project timelines and deadlines</li>
                  <li>• Technical specifications and requirements</li>
                  <li>• Safety compliance standards</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Chat Messages */}
        {messages.map((msg: Message) => (
          <div
            key={msg.id}
            className={`flex items-start space-x-3 animate-in fade-in duration-300 ${
              msg.role === 'user' ? 'justify-end' : ''
            }`}
            data-testid={`message-${msg.id}`}
          >
            {msg.role === 'assistant' && (
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                <Bot className="h-4 w-4 text-primary-foreground" />
              </div>
            )}
            
            <div className={`flex-1 ${msg.role === 'user' ? 'flex justify-end' : ''}`}>
              <div className={`rounded-lg p-4 max-w-3xl ${
                msg.role === 'user' 
                  ? 'bg-primary text-primary-foreground' 
                  : 'bg-muted'
              }`}>
                <p className={`text-sm whitespace-pre-wrap ${
                  msg.role === 'user' ? 'text-primary-foreground' : 'text-foreground'
                }`}>
                  {msg.content}
                </p>
                
                {/* Sources for AI responses */}
                {msg.role === 'assistant' && msg.sources && (
                  <div className="border-t border-border pt-3 mt-3">
                    <p className="text-xs font-medium text-muted-foreground mb-2">Sources:</p>
                    <div className="space-y-2">
                      {formatSources(msg.sources)}
                    </div>
                  </div>
                )}
              </div>
              
              {/* Message Actions for AI responses */}
              {msg.role === 'assistant' && (
                <div className="flex items-center space-x-2 mt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(msg.content)}
                    data-testid={`button-copy-${msg.id}`}
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    data-testid={`button-thumbs-up-${msg.id}`}
                  >
                    <ThumbsUp className="h-3 w-3" />
                  </Button>
                </div>
              )}
            </div>
            
            {msg.role === 'user' && (
              <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center flex-shrink-0">
                <User className="h-4 w-4 text-secondary-foreground" />
              </div>
            )}
          </div>
        ))}

        {/* Typing Indicator */}
        {isTyping && (
          <div className="flex items-start space-x-3 animate-in fade-in duration-300">
            <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="flex-1">
              <div className="bg-muted rounded-lg p-4">
                <div className="flex items-center space-x-2">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span className="text-sm text-muted-foreground">Analyzing documents...</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-border bg-card p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-end space-x-3">
            <div className="flex-1">
              <div className="relative">
                <Textarea
                  ref={textareaRef}
                  placeholder="Ask about certifications, deadlines, technical specs, or any other tender requirements..."
                  className="min-h-[44px] max-h-32 resize-none pr-20"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  data-testid="textarea-message-input"
                />
                <div className="absolute bottom-2 right-2 flex items-center space-x-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    data-testid="button-attach-file"
                  >
                    <Paperclip className="h-3 w-3" />
                  </Button>
                  <div className="text-xs text-muted-foreground">
                    {message.length}/2000
                  </div>
                </div>
              </div>
            </div>
            <Button
              onClick={handleSend}
              disabled={!message.trim() || sendMessageMutation.isPending}
              data-testid="button-send-message"
            >
              <Send className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </div>
          
          {/* Quick Actions */}
          <div className="flex items-center space-x-2 mt-3 flex-wrap gap-2">
            <span className="text-xs text-muted-foreground">Quick questions:</span>
            <Button
              variant="link"
              className="text-xs p-0 h-auto"
              onClick={() => handleQuickQuestion("project timeline")}
              data-testid="button-quick-timeline"
            >
              Project timeline
            </Button>
            <span className="text-muted-foreground">•</span>
            <Button
              variant="link"
              className="text-xs p-0 h-auto"
              onClick={() => handleQuickQuestion("budget requirements")}
              data-testid="button-quick-budget"
            >
              Budget requirements
            </Button>
            <span className="text-muted-foreground">•</span>
            <Button
              variant="link"
              className="text-xs p-0 h-auto"
              onClick={() => handleQuickQuestion("safety standards")}
              data-testid="button-quick-safety"
            >
              Safety standards
            </Button>
            {messages.length > 0 && (
              <>
                <span className="text-muted-foreground">•</span>
                <Button
                  variant="link"
                  className="text-xs p-0 h-auto text-destructive"
                  onClick={() => clearMessagesMutation.mutate()}
                  disabled={clearMessagesMutation.isPending}
                  data-testid="button-clear-chat"
                >
                  Clear chat
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
