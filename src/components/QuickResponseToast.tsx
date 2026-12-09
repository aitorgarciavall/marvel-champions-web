"use client";

import React from "react";
import { Sparkles, X } from "lucide-react";
import type { GamePromptAlert } from "@/types/marvel";

interface QuickResponseToastProps {
  prompt: GamePromptAlert | null | undefined;
  onTriggerOption: (optionId: string) => void;
  onDismiss: () => void;
}

export function QuickResponseToast({
  prompt,
  onTriggerOption,
  onDismiss,
}: QuickResponseToastProps) {
  if (!prompt || prompt.options.length === 0) return null;

  const toneBg =
    prompt.tone === "defense"
      ? "bg-[#0d3b26] border-black"
      : prompt.tone === "defeat"
      ? "bg-[#5c2c00] border-black"
      : prompt.tone === "ally"
      ? "bg-[#0f3478] border-black"
      : prompt.tone === "flip"
      ? "bg-[#3b1566] border-black"
      : "bg-[#4a3500] border-black";

  return (
    <div
      className={`comic-panel sticky top-0 z-20 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 ${toneBg}`}
    >
      <div className="space-y-0.5 min-w-[200px] flex-1">
        <div className="flex items-center gap-1.5 text-xs font-black text-[#ffde00] uppercase tracking-wider">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{prompt.title}</span>
        </div>
        <p className="text-[11px] text-slate-100 leading-snug">{prompt.subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {prompt.options.map((opt) => (
          <button
            key={opt.id}
            onClick={() => onTriggerOption(opt.id)}
            className="px-3 py-1.5 bg-[#ffde00] hover:bg-[#ffe838] text-black text-xs font-black cursor-pointer"
          >
            {opt.label}
          </button>
        ))}
        <button
          onClick={onDismiss}
          className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
          title="Ometre resposta"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
