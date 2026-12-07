import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ClickableAvatarProps {
  src?: string | null;
  alt: string;
  fallback: React.ReactNode;
  className?: string;
  fallbackClassName?: string;
  imageClassName?: string;
}

export function ClickableAvatar({
  src,
  alt,
  fallback,
  className,
  fallbackClassName,
  imageClassName,
}: ClickableAvatarProps) {
  const [open, setOpen] = useState(false);
  const hasImage = Boolean(src);

  return (
    <>
      <button
        type="button"
        className={cn("rounded-inherit inline-flex", hasImage ? "cursor-zoom-in" : "cursor-default")}
        onClick={(e) => {
          e.stopPropagation();
          if (hasImage) setOpen(true);
        }}
        aria-label={hasImage ? `View ${alt} photo` : undefined}
        disabled={!hasImage}
      >
        <Avatar className={className}>
          <AvatarImage src={src ?? undefined} alt={alt} className={imageClassName} />
          <AvatarFallback className={fallbackClassName}>{fallback}</AvatarFallback>
        </Avatar>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl border-none bg-transparent p-0 shadow-none [&>button]:bg-background/80 [&>button]:text-foreground">
          {src ? (
            <img
              src={src}
              alt={alt}
              className="max-h-[85vh] w-full rounded-lg object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
