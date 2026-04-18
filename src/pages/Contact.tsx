import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { AtSign, Info, Mail, MessageSquare, Send, User } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { useSession } from '../lib/useSession';
import type { SiteSettings } from '../types';

export default function Contact() {
  const { user } = useSession();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.getSettings().then((response) => setSettings(response.settings)).catch(console.error);
  }, []);

  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: prev.name || user.displayName || '',
        email: prev.email || user.email || ''
      }));
    }
  }, [user]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!formData.name || !formData.email || !formData.subject || !formData.message) {
      toast.error('Lutfen tum alanlari doldurun.');
      return;
    }

    setLoading(true);
    try {
      await api.submitContact({
        ...formData,
        userId: user?.uid ?? undefined,
      });
      toast.success('Mesajin basariyla gonderildi.');
      setFormData({
        name: user?.displayName || '',
        email: user?.email || '',
        subject: '',
        message: '',
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Mesaj gonderilemedi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-12">
      <div className="space-y-4 text-center">
        <h1 className="text-5xl font-black uppercase tracking-tighter italic">Bize Ulasin</h1>
        <p className="text-xs font-bold uppercase tracking-widest text-white/50">Gorus, oneri ve sikayetlerin icin formu doldurabilirsin.</p>
      </div>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        <div className="space-y-6 md:col-span-1">
          <div className="space-y-6 rounded-3xl border border-white/10 bg-white/5 p-8">
            <h3 className="flex items-center gap-2 text-xl font-black uppercase tracking-tighter italic">
              <Info size={20} className="text-orange-600" />
              Iletisim
            </h3>
            <div className="space-y-4">
              <div className="group flex items-center gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600/10 text-orange-600 transition-all group-hover:bg-orange-600 group-hover:text-white">
                  <Mail size={20} />
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase text-white/40">E-posta</div>
                  <div className="text-sm font-bold">{settings?.siteTitleText || settings?.siteName || 'Mangarsiv'}</div>
                </div>
              </div>
              {settings?.discordUrl && <a href={settings.discordUrl} target="_blank" rel="noreferrer" className="group flex items-center gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600/10 text-orange-600 transition-all group-hover:bg-orange-600 group-hover:text-white">
                  <MessageSquare size={20} />
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase text-white/40">Discord</div>
                  <div className="text-sm font-bold">{settings.discordUrl}</div>
                </div>
              </a>}
            </div>
          </div>
        </div>

        <div className="md:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-6 rounded-3xl border border-white/10 bg-white/5 p-8">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/40">
                  <User size={12} />
                  Adiniz
                </label>
                <input type="text" value={formData.name} onChange={(event) => setFormData({ ...formData, name: event.target.value })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" placeholder="Ad Soyad" />
              </div>
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/40">
                  <AtSign size={12} />
                  E-posta Adresiniz
                </label>
                <input type="email" value={formData.email} onChange={(event) => setFormData({ ...formData, email: event.target.value })} className="w-full rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" placeholder="ornek@mail.com" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Konu</label>
              <select 
                value={formData.subject} 
                onChange={(event) => setFormData({ ...formData, subject: event.target.value })} 
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600 appearance-none"
              >
                <option value="" disabled className="bg-black">Lütfen bir konu seçin</option>
                <option value="Öneri" className="bg-black">Öneri</option>
                <option value="Şikayet" className="bg-black">Şikayet</option>
                <option value="İletişim" className="bg-black">İletişim / Genel</option>
                <option value="Reklam" className="bg-black">Reklam & İşbirliği</option>
                <option value="Telif" className="bg-black">Telif Hakkı Bildirimi</option>
                <option value="Hata" className="bg-black">Hata Bildirimi</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Mesajiniz</label>
              <textarea value={formData.message} onChange={(event) => setFormData({ ...formData, message: event.target.value })} rows={6} className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" placeholder="Bize ne soylemek istersiniz?" />
            </div>

            <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-orange-600 py-5 font-black uppercase tracking-widest text-white shadow-xl shadow-orange-600/20 transition-all hover:bg-orange-700 disabled:opacity-50">
              {loading ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <><Send size={18} />Mesaji Gonder</>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
