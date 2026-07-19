"use client";

import { useCallback, useRef, useState } from "react";
import type { NutritionLabelData } from "@/components/NutritionLabel";

type UploadDropzoneProps = {
  conversationId: string;
  onUploadComplete: (data: {
    nutritionLabel: NutritionLabelData;
    userMessage: { id: string; role: string; content: string };
    summaryMessage: { id: string; role: string; content: string };
    imageUrl: string;
  }) => void;
};

export function UploadDropzone({
  conversationId,
  onUploadComplete,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadFile = useCallback(
    async (file: File) => {
      setError(null);
      setIsUploading(true);

      try {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch(
          `/api/conversations/${conversationId}/upload`,
          { method: "POST", body: formData },
        );

        const data = (await response.json()) as {
          error?: string;
          nutritionLabel?: NutritionLabelData & { id: string };
          userMessage?: { id: string; role: string; content: string };
          summaryMessage?: { id: string; role: string; content: string };
          imageUrl?: string;
        };

        if (!response.ok) {
          throw new Error(data.error ?? "Upload failed");
        }

        if (
          !data.nutritionLabel ||
          !data.userMessage ||
          !data.summaryMessage ||
          !data.imageUrl
        ) {
          throw new Error("Upload response missing expected fields");
        }

        onUploadComplete({
          nutritionLabel: data.nutritionLabel,
          userMessage: data.userMessage,
          summaryMessage: data.summaryMessage,
          imageUrl: data.imageUrl,
        });
      } catch (uploadError) {
        const message =
          uploadError instanceof Error ? uploadError.message : "Upload failed";
        setError(message);
      } finally {
        setIsUploading(false);
      }
    },
    [conversationId, onUploadComplete],
  );

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void uploadFile(file);
    }
    event.target.value = "";
  }

  function handleDragOver(event: React.DragEvent) {
    event.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(event: React.DragEvent) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: React.DragEvent) {
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  }

  function handleChooseFileClick() {
    inputRef.current?.click();
  }

  return (
    <div className="w-full max-w-lg">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex h-48 flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 text-center transition ${
          isDragging
            ? "border-zinc-500 bg-zinc-100"
            : "border-zinc-300 bg-zinc-50 hover:border-zinc-400 hover:bg-zinc-100"
        } ${isUploading ? "pointer-events-none opacity-60" : ""}`}
      >
        <span className="text-sm font-medium text-zinc-700">
          {isUploading ? "Analyzing your food photo..." : "Drop a food photo here"}
        </span>
        <span className="mt-2 text-xs text-zinc-500">
          JPEG, PNG, or WebP up to 10 MB
        </span>
        <button
          type="button"
          onClick={handleChooseFileClick}
          disabled={isUploading}
          className="mt-4 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-sm ring-1 ring-zinc-200 hover:bg-zinc-50 disabled:cursor-not-allowed"
        >
          Choose file
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleInputChange}
          aria-label={`Upload food photo for conversation ${conversationId}`}
        />
      </div>
      {error && (
        <p className="mt-3 text-center text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
