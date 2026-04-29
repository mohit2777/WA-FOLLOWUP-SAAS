"use client";

import { useMemo, useRef, useState } from "react";

import type { PromptVariableGroup } from "@/lib/prompt-config";

export function PromptEditorField(props: {
  label: string;
  value: string;
  rows: number;
  onChange: (value: string) => void;
  variableGroups: PromptVariableGroup[];
  placeholder?: string;
  helperText?: string;
}) {
  const {
    label,
    value,
    rows,
    onChange,
    variableGroups,
    placeholder,
    helperText,
  } = props;
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const variableOptions = useMemo(
    () =>
      variableGroups.flatMap((group) =>
        group.variables.map((variable) => ({
          ...variable,
          groupLabel: group.label,
        }))
      ),
    [variableGroups]
  );
  const [selectedToken, setSelectedToken] = useState(
    variableOptions[0]?.token || ""
  );

  const selectedVariable =
    variableOptions.find((variable) => variable.token === selectedToken) ||
    variableOptions[0] ||
    null;

  function insertToken(token: string) {
    if (!token) {
      return;
    }

    const textarea = textareaRef.current;
    if (!textarea) {
      onChange(value ? `${value}${token}` : token);
      return;
    }

    const selectionStart = textarea.selectionStart ?? value.length;
    const selectionEnd = textarea.selectionEnd ?? value.length;
    const nextValue =
      value.slice(0, selectionStart) + token + value.slice(selectionEnd);

    onChange(nextValue);

    requestAnimationFrame(() => {
      textarea.focus();
      const nextCursor = selectionStart + token.length;
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>

      {variableOptions.length > 0 ? (
        <div className="rounded-xl border border-dashed bg-accent/40 p-3">
          <div className="flex flex-col gap-2 md:flex-row">
            <select
              value={selectedToken}
              onChange={(event) => setSelectedToken(event.target.value)}
              className="flex-1 rounded-xl border bg-background px-3 py-2 text-sm"
            >
              {variableGroups.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.variables.map((variable) => (
                    <option key={variable.token} value={variable.token}>
                      {variable.label} - {variable.token}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              onClick={() => insertToken(selectedToken)}
              className="rounded-xl border bg-background px-3 py-2 text-sm font-medium hover:bg-accent"
            >
              Insert Variable
            </button>
          </div>

          {selectedVariable ? (
            <p className="mt-2 text-xs text-muted-foreground">
              <span className="font-medium">{selectedVariable.groupLabel}</span>
              {" - "}
              <code>{selectedVariable.token}</code>
              {" - "}
              {selectedVariable.description}
            </p>
          ) : null}
        </div>
      ) : null}

      <textarea
        ref={textareaRef}
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-xl border bg-background px-3 py-2 text-sm"
      />

      {helperText ? (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      ) : null}
    </div>
  );
}
