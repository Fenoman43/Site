import { useMemo } from 'react';
import DOMPurify from 'dompurify';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

type ChapterTextEditorProps = {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
};

const sanitizeHtml = (html: string) =>
  DOMPurify.sanitize(html || '<p><br></p>', {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'code', 'pre', 'a', 'img', 'ul', 'ol', 'li', 'blockquote'],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'src', 'alt'],
  });

export default function ChapterTextEditor({ value, onChange, rows = 16 }: ChapterTextEditorProps) {
  const editorHeight = Math.max(rows * 24, 360);
  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          ['bold', 'italic', 'underline', 'blockquote', 'code'],
          [{ list: 'ordered' }, { list: 'bullet' }],
          ['link', 'image'],
          ['clean'],
        ],
        handlers: {
          image(this: any) {
            const url = window.prompt('Gorsel URL');
            if (!url) return;
            const range = this.quill.getSelection(true);
            this.quill.insertEmbed(range.index, 'image', url, 'user');
          },
        },
      },
      clipboard: {
        matchVisual: false,
      },
    }),
    [],
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white">
      <ReactQuill
        theme="snow"
        value={value}
        onChange={(nextValue) => onChange(sanitizeHtml(nextValue))}
        modules={modules}
        formats={['bold', 'italic', 'underline', 'blockquote', 'code', 'list', 'bullet', 'link', 'image']}
        style={{ height: `${editorHeight}px` }}
      />
      <style>{`
        .ql-toolbar.ql-snow { border: 0; border-bottom: 1px solid rgba(0,0,0,0.12); }
        .ql-toolbar.ql-snow .ql-picker,
        .ql-toolbar.ql-snow .ql-stroke,
        .ql-toolbar.ql-snow .ql-fill { color: #18181b; stroke: #18181b; fill: #18181b; }
        .ql-container.ql-snow { border: 0; height: calc(${editorHeight}px - 42px); }
        .ql-editor { min-height: calc(${editorHeight}px - 42px); padding: 16px 18px; color: #18181b; background: #ffffff; }
        .ql-editor.ql-blank::before { color: rgba(24, 24, 27, 0.45); font-style: normal; }
        .ql-editor p { margin-bottom: 14px; }
      `}</style>
    </div>
  );
}
