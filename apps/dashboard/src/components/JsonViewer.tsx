"use client";

import { useMemo, useState, type ReactNode } from "react";

export interface JsonViewerProps {
  title?: string | undefined;
  data: unknown;
  defaultExpanded?: boolean | undefined;
}

function renderJsonValue(value: unknown, indent = 0): ReactNode {
  const pad = "  ".repeat(indent);
  const innerPad = "  ".repeat(indent + 1);

  if (value === null) {
    return <span className="json-null">null</span>;
  }

  if (value === undefined) {
    return <span className="json-null">undefined</span>;
  }

  if (typeof value === "string") {
    return <span className="json-string">{JSON.stringify(value)}</span>;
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
        <span className="json-punctuation">{"["}</span>
        {"\n"}
        {value.map((item, index) => (
          <span key={index}>
            {innerPad}
            {renderJsonValue(item, indent + 1)}
            {index < value.length - 1 ? (
              <span className="json-punctuation">,</span>
            ) : null}
            {"\n"}
          </span>
        ))}
        {pad}
        <span className="json-punctuation">{"]"}</span>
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
            {index < entries.length - 1 ? (
              <span className="json-punctuation">,</span>
            ) : null}
            {"\n"}
          </span>
        ))}
        {pad}
        <span className="json-punctuation">{"}"}</span>
      </>
    );
  }

  return <span className="json-string">{JSON.stringify(String(value))}</span>;
}

export function JsonViewer({
  title = "Payload JSON",
  data,
  defaultExpanded = true,
}: JsonViewerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [copied, setCopied] = useState(false);

  const rawText = useMemo(() => {
    try {
      return JSON.stringify(data, null, 2) ?? "null";
    } catch {
      return String(data);
    }
  }, [data]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="json-viewer">
      <div className="json-viewer-header">
        <button
          type="button"
          className="json-viewer-title"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span aria-hidden="true">{expanded ? "▾" : "▸"}</span>
          {title}
        </button>

        <div className="json-viewer-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => void handleCopy()}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {expanded ? (
        <pre className="json-pre" tabIndex={0}>
          <code>{renderJsonValue(data)}</code>
        </pre>
      ) : null}
    </div>
  );
}
