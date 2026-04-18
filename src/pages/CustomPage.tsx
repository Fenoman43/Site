import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { CustomPage as CustomPageType } from '../types';

const readMarker = (source: string, marker: string) => {
  const match = source.match(new RegExp(`\\[\\[${marker}\\]\\]([\\s\\S]*?)\\[\\[\\/${marker}\\]\\]`, 'i'));
  return match ? match[1].trim() : '';
};

const stripMarkers = (source: string) =>
  source
    .replace(/\[\[(lead|note|cta)\]\][\s\S]*?\[\[\/\1\]\]\n*/gi, '')
    .trim();

export default function CustomPage() {
  const { slug = '' } = useParams();
  const [page, setPage] = useState<CustomPageType | null>(null);

  useEffect(() => {
    if (!slug) return;
    api.getPageBySlug(slug).then((response) => setPage(response.page)).catch(() => setPage(null));
  }, [slug]);

  if (!page) return <div className="py-20 text-center text-2xl font-black uppercase italic tracking-tighter">Sayfa bulunamadi</div>;

  const lead = readMarker(page.body, 'lead');
  const note = readMarker(page.body, 'note');
  const cta = readMarker(page.body, 'cta');
  const [ctaLabel, ctaUrl] = cta.includes('|') ? cta.split('|') : ['', ''];
  const body = stripMarkers(page.body);

  return (
    <div className="mx-auto max-w-5xl space-y-8 rounded-[2rem] border border-white/10 bg-white/5 p-5 sm:p-8">
      <div>
        <div className="text-[10px] font-black uppercase tracking-widest text-orange-400">{page.location}</div>
        <h1 className="mt-3 text-3xl font-black uppercase italic tracking-tighter sm:text-5xl">{page.title}</h1>
        {lead && <div className="mt-4 max-w-3xl text-sm leading-7 text-white/55 sm:text-base">{lead}</div>}
      </div>

      {body && <div className="whitespace-pre-wrap break-words text-sm leading-8 text-white/75 sm:text-base">{body}</div>}

      {page.contentType === 'table' && page.table.length > 0 && (
        <div className="overflow-x-auto rounded-3xl border border-white/10">
          <table className="min-w-full table-auto bg-black/20 text-left text-sm text-white/80">
            <tbody>
              {page.table.map((row, rowIndex) => (
                <tr key={`${page.id}-${rowIndex}`} className="border-t border-white/10 first:border-t-0">
                  {row.map((cell, cellIndex) => (
                    <td key={`${page.id}-${rowIndex}-${cellIndex}`} className="min-w-[8rem] px-4 py-3 align-top break-words">
                      {String(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(ctaLabel || ctaUrl || note) && (
        <div className="space-y-4 rounded-3xl border border-white/10 bg-black/20 p-5">
          {note && <div className="whitespace-pre-wrap break-words text-sm leading-7 text-white/60">{note}</div>}
          {ctaLabel && ctaUrl && (
            <a href={ctaUrl} target="_blank" rel="noreferrer" className="inline-flex rounded-full bg-orange-600 px-5 py-3 text-[11px] font-black uppercase tracking-widest text-white">
              {ctaLabel}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
