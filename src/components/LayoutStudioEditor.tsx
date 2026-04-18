import { GripVertical, LayoutGrid, Monitor, RotateCcw, Save, Smartphone, Sparkles, Tablet } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { LayoutStudioConfig, LayoutStudioSection, SiteTemplatePageKey } from '../types';
import { DEFAULT_LAYOUT_STUDIO, getLayoutBlockById, getLayoutBlocksForPage, getLayoutTemplate, normalizeLayoutStudioConfig, type LayoutViewport } from '../lib/layoutStudio';
import { cn } from '../lib/utils';

type Props = {
  value?: LayoutStudioConfig;
  onChange: (next: LayoutStudioConfig) => void;
  onSave: () => Promise<void>;
  onReset: () => void;
  saving?: boolean;
};

type DragPayload =
  | { source: 'library'; blockId: string }
  | { source: 'canvas'; pageKey: SiteTemplatePageKey; sectionId: string; blockId: string };

const VIEWPORT_OPTIONS: Array<{ key: LayoutViewport; label: string; icon: typeof Monitor }> = [
  { key: 'desktop', label: 'Desktop', icon: Monitor },
  { key: 'tablet', label: 'Tablet', icon: Tablet },
  { key: 'mobile', label: 'Mobil', icon: Smartphone },
];

const parsePayload = (value: string): DragPayload | null => {
  try {
    return JSON.parse(value) as DragPayload;
  } catch {
    return null;
  }
};

const setSlotBlock = (section: LayoutStudioSection, blockId: string | null) => ({
  ...section,
  blockIds: blockId ? [blockId] : [],
});

export default function LayoutStudioEditor({ value, onChange, onSave, onReset, saving = false }: Props) {
  const config = normalizeLayoutStudioConfig(value || DEFAULT_LAYOUT_STUDIO);
  const [selectedPageKey, setSelectedPageKey] = useState<SiteTemplatePageKey>(config.pages[0]?.key || 'home');
  const [viewport, setViewport] = useState<LayoutViewport>('desktop');
  const selectedPage = config.pages.find((page) => page.key === selectedPageKey) || config.pages[0];
  const selectedTemplate = getLayoutTemplate(selectedPage.key)!;
  const availableBlocks = useMemo(() => getLayoutBlocksForPage(selectedPage.key), [selectedPage.key]);

  const updateConfig = (updater: (current: LayoutStudioConfig) => LayoutStudioConfig) => {
    onChange(updater(config));
  };

  const assignBlockToSlot = (payload: DragPayload, targetSectionId: string) => {
    updateConfig((current) => ({
      pages: current.pages.map((page) => {
        const nextSections = page.sections.map((section) => {
          if (payload.source === 'canvas' && page.key === payload.pageKey && section.id === payload.sectionId) {
            return setSlotBlock(section, null);
          }
          if (page.key === selectedPage.key && section.id === targetSectionId) {
            return setSlotBlock(section, payload.blockId);
          }
          return section;
        });
        return { ...page, sections: nextSections };
      }),
    }));
  };

  const clearSlot = (sectionId: string) => {
    updateConfig((current) => ({
      pages: current.pages.map((page) =>
        page.key !== selectedPage.key
          ? page
          : { ...page, sections: page.sections.map((section) => (section.id === sectionId ? setSlotBlock(section, null) : section)) },
      ),
    }));
  };

  const viewportFrameClass =
    viewport === 'desktop' ? 'w-full max-w-[1100px]' : viewport === 'tablet' ? 'mx-auto w-full max-w-[760px]' : 'mx-auto w-full max-w-[420px]';

  return (
    <div className="space-y-6 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-white/50">
            <LayoutGrid size={15} />
            Sayfa Sablon Editoru
          </div>
          <div className="mt-2 text-sm text-white/45">Bir sayfa maketi sec, bloklari slotlara birak. Grid otomatik hizalanir ve masaustu tablet mobil onizlemesi hazir gorunur.</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onReset} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/75">
            <RotateCcw size={12} className="mr-2 inline-block" />
            Varsayilana Don
          </button>
          <button type="button" onClick={() => void onSave()} disabled={saving} className="rounded-full bg-orange-600 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white disabled:opacity-60">
            <Save size={12} className="mr-2 inline-block" />
            {saving ? 'Kaydediliyor' : 'Sablonu Kaydet'}
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
            <div className="text-[10px] font-black uppercase tracking-widest text-white/45">Sayfa Sablonlari</div>
            <div className="mt-3 space-y-2">
              {config.pages.map((page) => (
                <button
                  key={page.key}
                  type="button"
                  onClick={() => setSelectedPageKey(page.key)}
                  className={cn(
                    'w-full rounded-2xl border px-4 py-3 text-left transition-all',
                    selectedPage.key === page.key ? 'border-orange-500/40 bg-orange-600/10 text-white' : 'border-white/10 bg-white/5 text-white/70',
                  )}
                >
                  <div className="text-xs font-black uppercase tracking-widest">{page.title}</div>
                  <div className="mt-1 text-[11px] text-white/45">{page.description}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/45">
              <Sparkles size={12} />
              Parca Kutuphanesi
            </div>
            <div className="mt-3 space-y-2">
              {availableBlocks.map((block) => (
                <div
                  key={block.id}
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData('application/layout-block', JSON.stringify({ source: 'library', blockId: block.id } satisfies DragPayload))}
                  className="cursor-grab rounded-2xl border border-white/10 bg-white/5 px-4 py-3 active:cursor-grabbing"
                >
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-white">
                    <GripVertical size={14} className="text-white/35" />
                    {block.label}
                  </div>
                  <div className="mt-1 text-[11px] text-white/45">{block.description}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/10 bg-black/20 p-4">
            <div>
              <div className="text-xs font-black uppercase tracking-widest text-white/45">{selectedTemplate.title}</div>
              <div className="mt-1 text-sm text-white/55">{selectedTemplate.description}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              {VIEWPORT_OPTIONS.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => setViewport(option.key)}
                    className={cn(
                      'rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest',
                      viewport === option.key ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/65',
                    )}
                  >
                    <Icon size={12} className="mr-2 inline-block" />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-[#090909] p-4 md:p-6">
            <div className={cn('rounded-[1.8rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-4 transition-all', viewportFrameClass)}>
              <div
                className="grid gap-4"
                style={{
                  gridTemplateColumns: `repeat(${selectedTemplate.columns[viewport]}, minmax(0, 1fr))`,
                }}
              >
                {selectedTemplate.slots.map((slot) => {
                  const section = selectedPage.sections.find((item) => item.id === slot.id);
                  const blockId = section?.blockIds?.[0] || null;
                  const block = blockId ? getLayoutBlockById(blockId) : null;
                  return (
                    <div
                      key={slot.id}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        const payload = parsePayload(event.dataTransfer.getData('application/layout-block'));
                        if (payload) assignBlockToSlot(payload, slot.id);
                      }}
                      className="rounded-[1.5rem] border border-dashed border-white/12 bg-white/[0.03] p-3"
                      style={{
                        gridColumn: `span ${Math.min(slot.span[viewport], selectedTemplate.columns[viewport])} / span ${Math.min(slot.span[viewport], selectedTemplate.columns[viewport])}`,
                        minHeight: slot.minHeight,
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-widest text-white/45">{slot.title}</div>
                          <div className="mt-1 text-[11px] text-white/35">{slot.description}</div>
                        </div>
                        {block && (
                          <button type="button" onClick={() => clearSlot(slot.id)} className="rounded-full bg-red-600/80 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white">
                            Temizle
                          </button>
                        )}
                      </div>

                      <div className="mt-3">
                        {block ? (
                          <div
                            draggable
                            onDragStart={(event) =>
                              event.dataTransfer.setData(
                                'application/layout-block',
                                JSON.stringify({ source: 'canvas', pageKey: selectedPage.key, sectionId: slot.id, blockId: block.id } satisfies DragPayload),
                              )
                            }
                            className="cursor-grab rounded-[1.25rem] border border-orange-500/25 bg-orange-600/10 px-4 py-4 active:cursor-grabbing"
                          >
                            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-white">
                              <GripVertical size={14} className="text-white/35" />
                              {block.label}
                            </div>
                            <div className="mt-2 text-[11px] text-white/55">{block.description}</div>
                          </div>
                        ) : (
                          <div className="flex h-full min-h-[4.5rem] items-center justify-center rounded-[1.25rem] border border-white/8 bg-black/20 px-4 text-center text-[11px] font-bold uppercase tracking-[0.18em] text-white/30">
                            Bu slota parca birak
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
