import React from 'react';
import { Bold, Italic, EyeOff, Underline } from 'lucide-react';
import { cn } from '../lib/utils';

interface TextEditorToolbarProps {
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export default function TextEditorToolbar({ textareaRef, value, onChange, className }: TextEditorToolbarProps) {
  const insertText = (before: string, after: string = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.substring(start, end);
    const beforeText = value.substring(0, start);
    const afterText = value.substring(end);

    const newValue = `${beforeText}${before}${selectedText}${after}${afterText}`;
    onChange(newValue);

    setTimeout(() => {
      textarea.focus();
      if (selectedText.length > 0) {
        const selectionStart = start + before.length;
        const selectionEnd = selectionStart + selectedText.length;
        textarea.setSelectionRange(selectionStart, selectionEnd);
        return;
      }
      const cursorPos = start + before.length;
      textarea.setSelectionRange(cursorPos, cursorPos);
    }, 0);
  };

  const tools = [
    { icon: Bold, label: 'Kalın', action: () => insertText('**', '**') },
    { icon: Italic, label: 'Eğik', action: () => insertText('*', '*') },
    { icon: Underline, label: 'Alt Çizgi', action: () => insertText('__', '__') },
    { icon: EyeOff, label: 'Spoiler', action: () => insertText('||', '||') },
  ];

  return (
    <div className={cn("flex items-center gap-1 border-b border-white/5 bg-black/20 px-2 py-1", className)}>
      {tools.map((tool, index) => (
        <button
          key={index}
          type="button"
          onClick={tool.action}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-white/40 transition-all hover:bg-white/5 hover:text-white"
          title={tool.label}
        >
          <tool.icon size={14} />
        </button>
      ))}
    </div>
  );
}
