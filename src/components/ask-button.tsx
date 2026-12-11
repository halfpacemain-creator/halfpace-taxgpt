import { useNavigate } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import type { ReactNode } from "react";

import { newThreadId } from "@/lib/threads";
import { cn } from "@/lib/utils";

/** Opens a new TaxGPT chat with the question already asked. */
export function AskButton({
  question,
  children,
  className,
}: {
  question: string;
  children?: ReactNode;
  className?: string;
}) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() =>
        void navigate({
          to: "/chat/$threadId",
          params: { threadId: newThreadId() },
          search: { q: question },
        })
      }
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline",
        className,
      )}
    >
      <MessageSquare className="h-4 w-4" />
      {children ?? "Ask HalfPace® TaxGPT"}
    </button>
  );
}
