import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import AdminBanMenu from '../components/admin/AdminBanMenu';
import { api } from '../lib/api';
import type { Comment, UserProfile } from '../types';

export default function AdminCommentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [comment, setComment] = useState<Comment | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    const load = async () => {
      const [commentsRes, usersRes] = await Promise.all([api.getAdminComments(), api.getAdminUsers()]);
      setComment(commentsRes.items.find((item) => item.id === id) || null);
      setUsers(usersRes.items);
    };
    void load();
  }, [id]);

  const targetUser = useMemo(() => users.find((item) => item.uid === comment?.userId) || null, [comment, users]);

  const patchUser = async (payload: Partial<UserProfile>) => {
    if (!targetUser) return;
    const response = await api.updateAdminUser(targetUser.uid, payload);
    setUsers((current) => current.map((item) => (item.uid === targetUser.uid ? response.user : item)));
  };

  const setBanUntil = async (field: 'commentBanUntil' | 'reviewBanUntil', days?: number) => {
    if (!targetUser) return;
    const value = days ? new Date(Date.now() + days * 86400000).toISOString() : null;
    await patchUser({ [field]: value } as Partial<UserProfile>);
  };

  if (!comment) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/admin" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/70">
        <ArrowLeft size={14} />
        Panele Don
      </Link>

      <div className="rounded-[2rem] border border-white/10 bg-white/5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Yorum Detayi</div>
            <h1 className="mt-2 text-3xl font-black uppercase tracking-tighter italic">{comment.userName}</h1>
            <div className="mt-2 text-sm text-white/45">{targetUser?.email || ''}</div>
          </div>
          <div className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white/70">
            +{comment.likes} / -{comment.dislikes}
          </div>
        </div>

        <div className="mt-6 rounded-3xl border border-white/10 bg-black/30 p-5">
          <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Icerik</div>
          <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/75">{comment.text}</div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" onClick={() => void api.deleteComment(comment.id).then(() => { navigate('/admin'); toast.success('Yorum silindi.'); })} className="rounded-full bg-red-600 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white">
            <Trash2 size={12} className="mr-2 inline" />
            Yorumu Sil
          </button>
          {targetUser && <AdminBanMenu user={targetUser} onGeneralBanToggle={() => void patchUser({ isBanned: !targetUser.isBanned }).then(() => toast.success('Ban guncellendi.'))} onApplyCommentBan={(days) => void setBanUntil('commentBanUntil', days).then(() => toast.success('Yorum bani uygulandi.'))} onApplyReviewBan={(days) => void setBanUntil('reviewBanUntil', days).then(() => toast.success('Inceleme bani uygulandi.'))} onClearCommentBan={() => void setBanUntil('commentBanUntil').then(() => toast.success('Yorum bani kaldirildi.'))} onClearReviewBan={() => void setBanUntil('reviewBanUntil').then(() => toast.success('Inceleme bani kaldirildi.'))} />}
        </div>
      </div>
    </div>
  );
}
