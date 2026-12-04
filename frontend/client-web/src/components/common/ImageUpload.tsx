import { useRef, useState } from "react";
import { ImagePlus, X, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

interface ImageUploadProps {
  value?: string;
  onChange: (value: string | undefined) => void;
  aspect?: "square" | "wide";
}

export function ImageUpload({
  value,
  onChange,
  aspect = "square",
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | undefined>(value);
  const [error, setError] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be 5 MB or smaller.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setPreview(dataUrl);
      onChange(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const remove = () => {
    setPreview(undefined);
    setError(null);
    onChange(undefined);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="space-y-2">
      <div
        className={cn(
          "group relative flex items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/40",
          aspect === "square" ? "h-40 w-40" : "aspect-video w-full"
        )}
      >
        {preview ? (
          <>
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="h-full w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              aria-label="Expand image"
            >
              <img
                src={preview}
                alt="Preview"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/55 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                <ZoomIn className="h-3 w-3" aria-hidden />
                View
              </span>
            </button>
            <button
              type="button"
              onClick={remove}
              className="absolute right-2 top-2 rounded-lg border border-border bg-card p-1.5 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background group-hover:opacity-100"
              aria-label="Remove image"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ImagePlus className="h-8 w-8" aria-hidden />
            <span className="text-xs font-medium">Upload image</span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">
        {preview ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-sm text-primary-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Replace image
          </button>
        ) : (
          "JPG, PNG or GIF. Max 5MB."
        )}
      </p>

      <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
        <DialogContent className="max-w-3xl border-none bg-transparent p-0 shadow-none sm:max-w-4xl">
          <DialogTitle className="sr-only">Image preview</DialogTitle>
          {preview ? (
            <img
              src={preview}
              alt="Expanded preview"
              className="max-h-[85vh] w-full rounded-lg object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
