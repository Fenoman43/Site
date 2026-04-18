import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flag, Info, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import type { ReportType } from '../types';
import { useSession } from '../lib/useSession';
import { api } from '../lib/api';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetId: string;
  targetType: 'series' | 'chapter' | 'comment' | 'review';
  seriesId?: string;
  chapterId?: string;
}

const CONTENT_REPORT_LABELS: Record<string, string> = {
  broken_image: 'Bozuk görsel',
  wrong_translation: 'Hatalı çeviri',
  inappropriate: 'Uygunsuz içerik',
  other: 'Diğer',
};

const SOCIAL_REPORT_LABELS: Record<string, string> = {
  spam_ads: 'Spam / Reklam',
  insult_hate: 'Hakaret / Nefret söylemi',
  harassment: 'Taciz / Zorbalık',
  inappropriate: 'Uygunsuz içerik',
  toxic_comment: 'Zararlı yorum',
  other: 'Diğer',
};

const TARGET_LABELS: Record<ReportModalProps['targetType'], string> = {
  series: 'Seri',
  chapter: 'Bölüm',
  comment: 'Yorum',
  review: 'İnceleme',
};

export default function ReportModal({ isOpen, onClose, targetId, targetType, seriesId, chapterId }: ReportModalProps) {
  const { user } = useSession();
  const reportOptions = useMemo(
    () => (targetType === 'comment' || targetType === 'review' ? SOCIAL_REPORT_LABELS : CONTENT_REPORT_LABELS),
    [targetType],
  );
  const [type, setType] = useState<ReportType>('broken_image');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const firstType = Object.keys(reportOptions)[0] as ReportType | undefined;
    if (firstType && !reportOptions[type]) setType(firstType);
  }, [reportOptions, type]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) {
      toast.error('Rapor göndermek için giriş yapmalısın.');
      return;
    }
    if (!reason.trim()) {
      toast.error('Lütfen kısa bir açıklama yaz.');
      return;
    }

    setLoading(true);
    try {
      await api.createReport({
        targetId,
        targetType,
        seriesId,
        chapterId,
        type,
        description: reason.trim(),
      });
      toast.success('Raporun gönderildi.');
      setReason('');
      setType(Object.keys(reportOptions)[0] as ReportType);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Rapor gönderilemedi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
          <motion.div initial={{ opacity: 0, scale: 0.95, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 16 }} className="relative w-full max-w-md overflow-hidden rounded-[2.5rem] border border-white/10 bg-[#0a0a0a] p-8 shadow-2xl">
            <div className="absolute left-0 top-0 h-1 w-full bg-orange-600" />
            <div className="mb-8 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600/10 text-orange-600">
                  <Flag size={20} />
                </div>
                <div>
                  <h3 className="text-xl font-black uppercase tracking-tighter italic">Rapor Et</h3>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">{TARGET_LABELS[targetType]} bildirimi</p>
                </div>
              </div>
              <button type="button" onClick={onClose} className="rounded-full p-2 text-white/40 transition-colors hover:bg-white/5 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Bildiri Türü</label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(reportOptions).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setType(key as ReportType)}
                      className={`rounded-xl border px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${
                        type === key ? 'border-orange-600 bg-orange-600 text-white shadow-lg shadow-orange-600/20' : 'border-white/10 bg-white/5 text-white/50 hover:border-white/20'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Açıklama</label>
                <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={4} className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" placeholder="Sorunu detaylıca açıkla..." />
              </div>

              <div className="flex gap-3 rounded-2xl border border-orange-600/10 bg-orange-600/5 p-4">
                <Info size={16} className="mt-0.5 shrink-0 text-orange-600" />
                <p className="text-[10px] font-bold uppercase tracking-tight text-white/50">Gereksiz veya yanıltıcı raporlar hesabın için kısıtlama sebebi olabilir.</p>
              </div>

              <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-orange-600 py-5 font-black uppercase tracking-widest text-white shadow-xl shadow-orange-600/20 transition-all hover:bg-orange-700 disabled:opacity-50">
                {loading ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <><Send size={18} />Raporu Gönder</>}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
