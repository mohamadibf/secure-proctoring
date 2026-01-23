import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Copy, Check, Users } from "lucide-react";

interface CourseAccessCodeProps {
  accessCode: string;
  courseTitle: string;
  enrolledCount?: number;
}

export function CourseAccessCode({
  accessCode,
  courseTitle,
  enrolledCount = 0,
}: CourseAccessCodeProps) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(accessCode);
      setCopied(true);
      toast({
        title: "Code copié !",
        description: `Le code d'accès "${accessCode}" a été copié dans le presse-papiers.`,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de copier le code.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex items-center gap-4 p-4 rounded-xl bg-secondary/50">
      <div className="flex-1">
        <p className="text-sm text-muted-foreground mb-1">Code d'accès</p>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xl font-bold text-foreground tracking-widest">
            {accessCode}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="h-8 w-8 p-0"
          >
            {copied ? (
              <Check className="w-4 h-4 text-accent" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>
      <div className="flex items-center gap-2 text-muted-foreground">
        <Users className="w-4 h-4" />
        <span className="text-sm">{enrolledCount} inscrit{enrolledCount !== 1 ? "s" : ""}</span>
      </div>
    </div>
  );
}
