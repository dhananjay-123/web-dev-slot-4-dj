"use client";

import { useState } from "react";
import type { Program } from "@/engine/ast";
import { generate, type Language } from "@/engine/codegen";
import { PixelIcon } from "../ui/PixelIcon";

const LANGUAGES: [Language, string][] = [["cpp", "C++"], ["python", "Python"], ["javascript", "JavaScript"]];

export function CodeView({ program }: { program: Program }) {
  const [language, setLanguage] = useState<Language>("cpp");
  const [copied, setCopied] = useState(false);
  const code = generate(program, language);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The code is on screen and can still be copied by hand.
    }
  }

  if (!program.length) return <p className="text-muted">Snap some blocks under “when I press Run” first. Your code shows up here.</p>;
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        {LANGUAGES.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={language === id} onClick={() => setLanguage(id)} className={`btn ${language === id ? "btn-main" : ""}`}>
            {name}
          </button>
        ))}
        <button type="button" onClick={copy} className="btn ml-auto">
          <PixelIcon name={copied ? "check" : "copy"} /> {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="slot overflow-x-auto p-4 font-mono text-sm leading-relaxed">
        <code>{code}</code>
      </pre>
    </>
  );
}
