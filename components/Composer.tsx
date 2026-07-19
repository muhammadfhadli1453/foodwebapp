"use client";

type ComposerProps = {
  onSend: (content: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

export function Composer({
  onSend,
  disabled = false,
  placeholder = "Ask about this food...",
}: ComposerProps) {
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.namedItem("message") as HTMLTextAreaElement;
    const value = input.value.trim();

    if (!value || disabled) {
      return;
    }

    onSend(value);
    input.value = "";
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-zinc-200 bg-white p-4"
    >
      <div className="mx-auto flex w-full max-w-3xl items-end gap-3">
        <textarea
          name="message"
          rows={1}
          disabled={disabled}
          placeholder={placeholder}
          onKeyDown={handleKeyDown}
          className="max-h-32 min-h-[44px] flex-1 resize-y rounded-xl border border-zinc-300 px-4 py-3 text-sm text-zinc-900 outline-none ring-zinc-400 focus:ring-2 disabled:cursor-not-allowed disabled:bg-zinc-50"
        />
        <button
          type="submit"
          disabled={disabled}
          className="rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400"
        >
          Send
        </button>
      </div>
    </form>
  );
}
