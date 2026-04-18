import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import AdminBanMenu from '../components/admin/AdminBanMenu';
import { api } from '../lib/api';
import type { Comment, Report, UserProfile } from '../types';

export default function AdminReportDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [report, setReport] = useState<Report | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    const load = async () => {
      const [reportsRes, commentsRes, usersRes] = await Promise.all([api.getAdminReports(), api.getAdminComments(), api.getAdminUsers()]);
      setReport(reportsRes.items.find((item) => item.id === id) || null);
      setComments(commentsRes.items);
      setUsers(usersRes.items);
    };
    void load();
  }, [id]);

  const targetComment = useMemo(
    () => (report?.targetType === 'comment' ? comments.find((comment) => comment.id === (report.commentId || report.targetId)) || null : null),
    [comments, report],
  );
  const targetUser = useMemo(() => {
    if (report?.targetUserId) return users.find((item) => item.uid === report.targetUserId) || null;
    if (targetComment?.userId) return users.find((item) => item.uid === targetComment.userId) || null;
    if (report?.targetUserName) return users.find((item) => item.displayName === report.targetUserName) || null;
    return null;
  }, [report?.targetUserId, report?.targetUserName, targetComment, users]);
  const targetAuthorName = targetUser?.displayName || targetComment?.userName || report?.targetUserName || 'Bilinmiyor';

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

  if (!report) return null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link to="/admin" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/70">
        <ArrowLeft size={14} />
        Panele Don
      </Link>

      <div className="rounded-[2rem] border border-white/10 bg-white/5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Bildiri Detayi</div>
            <h1 className="mt-2 text-3xl font-black uppercase tracking-tighter italic">{report.type}</h1>
            <div className="mt-2 text-sm text-white/45">{report.userName}</div>
          </div>
          <div className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white/70">{report.status}</div>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-[1.25fr_0.85fr]">
          <div className="space-y-4">
            <div className="rounded-3xl border border-white/10 bg-black/30 p-5">
              <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Hedef Kullanici</div>
              <div className="mt-3 text-lg font-black uppercase italic text-white">{targetAuthorName}</div>
              <div className="mt-1 text-xs text-white/40">{targetUser?.email || ''}</div>
            </div>
            <div className="rounded-3xl border border-white/10 bg-black/30 p-5">
              <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Aciklama</div>
              <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/75">{report.description}</div>
            </div>
            {report.targetType === 'review' && (
              <div className="rounded-3xl border border-white/10 bg-black/30 p-5">
                <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Raporlanan Inceleme</div>
                <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/75">{report.targetBody || '-'}</div>
              </div>
            )}
            {report.targetType === 'post' && (
              <div className="rounded-3xl border border-white/10 bg-black/30 p-5">
                <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Raporlanan Gonderi</div>
                <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/75">{report.targetBody || '-'}</div>
              </div>
            )}
            {report.targetType === 'post_comment' && (
              <div className="rounded-3xl border border-white/10 bg-black/30 p-5">
                <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Raporlanan Akis Yorumu</div>
                <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/75">{report.targetBody || '-'}</div>
              </div>
            )}
            {targetComment && (
              <div className="rounded-3xl border border-white/10 bg-black/30 p-5">
                <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Raporlanan Yorum</div>
                <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/75">{targetComment.text}</div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded-3xl border border-white/10 bg-black/30 p-5">
              <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Moderasyon</div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => void api.updateAdminReport(report.id, 'resolved').then((response) => { setReport(response.report); toast.success('Guncellendi.'); })} className="rounded-full bg-green-600 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white">Guvenli</button>
                <button type="button" onClick={() => void api.updateAdminReport(report.id, 'dismissed').then((response) => { setReport(response.report); toast.success('Guncellendi.'); })} className="rounded-full bg-red-600 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white">Reddet</button>
                {targetComment && <button type="button" onClick={() => void api.deleteComment(targetComment.id).then(async () => { await api.updateAdminReport(report.id, 'resolved'); navigate('/admin'); toast.success('Yorum silindi.'); })} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/80"><Trash2 size={12} className="mr-2 inline" />Yorumu Sil</button>}
                {report.targetType === 'post_comment' && report.targetId && <button type="button" onClick={() => void api.deletePostComment(report.targetId!).then(async () => { await api.updateAdminReport(report.id, 'resolved'); navigate('/admin'); toast.success('Akis yorumu silindi.'); })} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/80"><Trash2 size={12} className="mr-2 inline" />Akis Yorumunu Sil</button>}
                {report.targetType === 'post' && report.targetId && <button type="button" onClick={() => void api.deletePost(report.targetId!).then(async () => { await api.updateAdminReport(report.id, 'resolved'); navigate('/admin'); toast.success('Gonderi silindi.'); })} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/80"><Trash2 size={12} className="mr-2 inline" />Gonderiyi Sil</button>}
                {report.targetType === 'review' && report.seriesId && report.targetId && <button type="button" onClick={() => void api.deleteReview(report.seriesId!, report.targetId!).then(async () => { await api.updateAdminReport(report.id, 'resolved'); navigate('/admin'); toast.success('Inceleme silindi.'); })} className="rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/80"><Trash2 size={12} className="mr-2 inline" />Incelemeyi Sil</button>}
                {targetUser && <AdminBanMenu user={targetUser} onGeneralBanToggle={() => void patchUser({ isBanned: !targetUser.isBanned }).then(() => toast.success('Ban guncellendi.'))} onApplyCommentBan={(days) => void setBanUntil('commentBanUntil', days).then(() => toast.success('Yorum bani uygulandi.'))} onApplyReviewBan={(days) => void setBanUntil('reviewBanUntil', days).then(() => toast.success('Inceleme bani uygulandi.'))} onClearCommentBan={() => void setBanUntil('commentBanUntil').then(() => toast.success('Yorum bani kaldirildi.'))} onClearReviewBan={() => void setBanUntil('reviewBanUntil').then(() => toast.success('Inceleme bani kaldirildi.'))} />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
