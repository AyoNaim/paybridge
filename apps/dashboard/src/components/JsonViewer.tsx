
"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export interface JsonViewerProps {
  title?: string | undefined;
  data: unknown;
  defaultExpanded?: boolean | undefined;
}

type CopyStatus = "idle" | "copied" | "error";

/**
 * Converts values that JSON cannot normally represent into readable
 * placeholders, and prevents circular references from crashing the viewer.
 */
function serialiseJson(data: unknown): string {
  const seen = new WeakSet<object>();

  try {
    const result = JSON.stringify(
      data,
      (_key, value: unknown) => {
        if (typeof value === "bigint") {
          return `${value.toString()}n`;
        }

        if (typeof value === "undefined") {
          return "[undefined]";
        }

        if (typeof value === "function") {
          return `[Function${value.name ? `: ${value.name}` : ""}]`;
        }

        if (typeof value === "symbol") {
          return value.toString();
        }

        if (typeof value === "object" && value !== null) {
          if (seen.has(value)) {
            return "[Circular / repeated reference]";
          }

          seen.add(value);
        }

        return value;
      },
      2,
    );

    return result ?? String(data);
  } catch {
    return String(data);
  }
}

function renderJsonValue(value: unknown, indent = 0): ReactNode {
  const pad = "  ".repeat(indent);
  const innerPad = "  ".repeat(indent + 1);

  if (value === null) {
    return <span className="json-null">null</span>;
  }

  if (typeof value === "string") {
    return (
      <span className="json-string">{JSON.stringify(value)}</span>
    );
  }

  if (typeof value === "number") {
    return <span className="json-number">{String(value)}</span>;
  }

  if (typeof value === "boolean") {
    return <span className="json-boolean">{String(value)}</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="json-punctuation">[]</span>;
    }

    return (
      <>
        <span className="json-punctuation">[</span>
        {"\n"}
        {value.map((item, index) => (
          <span key={index}>
            {innerPad}
            {renderJsonValue(item, indent + 1)}
            {index < value.length - 1 && (
              <span className="json-punctuation">,</span>
            )}
            {"\n"}
          </span>
        ))}
        {pad}
        <span className="json-punctuation">]</span>
      </>
    );
  }

  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);

    if (entries.length === 0) {
      return <span className="json-punctuation">{"{}"}</span>;
    }

    return (
      <>
        <span className="json-punctuation">{"{"}</span>
        {"\n"}
        {entries.map(([key, entryValue], index) => (
          <span key={key}>
            {innerPad}
            <span className="json-key">{JSON.stringify(key)}</span>
            <span className="json-punctuation">: </span>
            {renderJsonValue(entryValue, indent + 1)}
            {index < entries.length - 1 && (
              <span className="json-punctuation">,</span>
            )}
            {"\n"}
          </span>
        ))}
        {pad}
        <span className="json-punctuation">{"}"}</span>
      </>
    );
  }

  return <span className="json-null">{String(value)}</span>;
}

export function JsonViewer({
  title = "Payload JSON",
  data,
  defaultExpanded = true,
}: JsonViewerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");

  const copyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const rawText = useMemo(() => serialiseJson(data), [data]);

  const formattedData = useMemo(() => {
    try {
      return JSON.parse(rawText) as unknown;
    } catch {
      return null;
    }
  }, [rawText]);

  const isValidJson = useMemo(() => {
    try {
      JSON.parse(rawText);
      return true;
    } catch {
      return false;
    }
  }, [rawText]);

  const lineCount = rawText.split("\n").length;

  useEffect(() => {
    return () => {
      if (copyTimeout.current !== null) {
        clearTimeout(copyTimeout.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    if (copyTimeout.current !== null) {
      clearTimeout(copyTimeout.current);
    }

    try {
      await navigator.clipboard.writeText(rawText);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }

    copyTimeout.current = setTimeout(() => {
      setCopyStatus("idle");
      copyTimeout.current = null;
    }, 1800);
  };

  return (
    <section className="json-viewer" aria-label={title}>
      <header className="json-viewer-header">
        <button
          type="button"
          className="json-viewer-title"
          aria-expanded={expanded}
          onClick={() => setExpanded((previous) => !previous)}
        >
          <span
            className={`json-viewer-chevron ${expanded ? "is-expanded" : ""}`}
            aria-hidden="true"
          >
            ›
          </span>

          <span className="json-viewer-heading">{title}</span>

          <span className="json-viewer-format">JSON</span>
        </button>

        <div className="json-viewer-actions">
          <span className="json-viewer-line-count">
            {lineCount} {lineCount === 1 ? "line" : "lines"}
          </span>

          <button
            type="button"
            className={`json-copy-button ${copyStatus !== "idle" ? `is-${copyStatus}` : ""}`}
            onClick={() => void handleCopy()}
            aria-label={
              copyStatus === "copied"
                ? "JSON copied to clipboard"
                : copyStatus === "error"
                  ? "Copy failed"
                  : "Copy JSON to clipboard"
            }
          >
            <span aria-hidden="true">
              {copyStatus === "copied"
                ? "✓"
                : copyStatus === "error"
                  ? "!"
                  : "⧉"}
            </span>
            <span>
              {copyStatus === "copied"
                ? "Copied"
                : copyStatus === "error"
                  ? "Failed"
                  : "Copy"}
            </span>
          </button>
        </div>
      </header>

      {expanded && (
        <div className="json-viewer-content">
          <pre className="json-pre" tabIndex={0}>
            <code>
              {isValidJson
                ? renderJsonValue(formattedData)
                : rawText}
            </code>
          </pre>
        </div>
      )}
    </section>
  );
}
