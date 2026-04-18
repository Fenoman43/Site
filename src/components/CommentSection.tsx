import { useEffect, useState, useRef } from 'react';
import type { Dispatch, FC, FormEvent, SetStateAction } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CornerDownRight, Flag, MessageSquare, Reply, Send, ThumbsDown, ThumbsUp, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Comment } from '../types';
import { cn } from '../lib/utils';
import { api } from '../lib/api';
import { useSession } from '../lib/useSession';
import ReportModal from './ReportModal';
import UserAvatar from './UserAvatar';
import { formatDisplayRoles } from '../lib/roles';
import { openUserCardWithEvent } from './UserCardModal';
import EmojiStickerPicker from './EmojiStickerPicker';
import { renderTextWithCosmetics } from '../lib/textRenderer';
import TextEditorToolbar from './TextEditorToolbar';
import { useConfirm } from './ConfirmContext';

const DEFAULT_COMMENT_LIMIT = 500;
const EXTENDED_COMMENT_LIMIT = 2200;
const COLLAPSED_COMMENT_MAX_HEIGHT = 112;

const insertWrappedText = (
  textarea: HTMLTextAreaElement | null,
  value: string,
  setValue: Dispatch<SetStateAction<string>>,
  before: string,
  after: string = '',
) => {
  if (!textarea) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selectedText = value.slice(start, end);
  const nextValue = `${value.slice(0, start)}${before}${selectedText}${after}${value.slice(end)}`;
  setValue(nextValue);

  window.setTimeout(() => {
    textarea.focus();
    const cursorStart = start + before.length;
    const cursorEnd = selectedText ? cursorStart + selectedText.length : cursorStart;
    textarea.setSelectionRange(cursorStart, cursorEnd);
  }, 0);
};

const ExpandableCommentText = ({ comment }: { comment: Comment }) => {
  const [expanded, setExpanded] = useState(false);
  const shouldCollapse = comment.text.length > 320;

  return (
    <div className="space-y-2">
      <div
        className={cn(
          'overflow-hidden transition-[max-height] duration-300',
          shouldCollapse && !expanded && 'max-h-28',
        )}
        style={shouldCollapse && !expanded ? { maxHeight: `${COLLAPSED_COMMENT_MAX_HEIGHT}px` } : undefined}
      >
        <p className={cn('whitespace-pre-wrap break-words text-sm leading-relaxed text-white/80', comment.activeTextEffect || '')}>
          {renderTextWithCosmetics(comment.text)}
        </p>
      </div>
      {shouldCollapse && (
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          className="text-[10px] font-black uppercase tracking-[0.18em] text-white/45 transition-colors hover:text-orange-300"
        >
          {expanded ? 'Daha Az Goster' : 'Devamini Goster'}
        </button>
      )}
    </div>
  );
};

interface CommentItemProps {
  comment: Comment;
  replies: Comment[];
  currentUserId?: string;
  currentUserIsAdmin?: boolean;
  maxCommentLength: number;
  replyTo: string | null;
  replyTargetName: string | null;
  replyComment: string;
  setReplyTo: (value: string | null, targetName?: string | null) => void;
  setReplyComment: Dispatch<SetStateAction<string>>;
  onSubmit: (event: FormEvent, targetId?: string) => void;
  onLike: (commentId: string) => void;
  onDislike: (commentId: string) => void;
  onReport: (commentId: string) => void;
  onDelete: (commentId: string) => void;
  onAdminModerate: (commentId: string) => void;
  isReply?: boolean;
  highlightedCommentId?: string | null;
}


const CommentItem: FC<CommentItemProps> = ({
  comment,
  replies,
  currentUserId,
  currentUserIsAdmin,
  maxCommentLength,
  replyTo,
  replyTargetName,
  replyComment,
  setReplyTo,
  setReplyComment,
  onSubmit,
  onLike,
  onDislike,
  onReport,
  onDelete,
  onAdminModerate,
  isReply = false,
  highlightedCommentId,
}) => {
  const isLiked = !!currentUserId && comment.likedBy?.includes(currentUserId);
  const isDisliked = !!currentUserId && comment.dislikedBy?.includes(currentUserId);
  const replyRef = useRef<HTMLTextAreaElement>(null);
  const insertSpoiler = () => {
    insertWrappedText(replyRef.current, replyComment, setReplyComment, '||', '||');
  };

  return (
    <div id={`comment-${comment.id}`} className={cn('scroll-mt-32 space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4 transition-all', isReply && 'ml-10 bg-white/[0.03]', highlightedCommentId === comment.id && 'border-cyan-400 bg-cyan-400/10 ring-2 ring-cyan-400/40 shadow-[0_0_0_1px_rgba(34,211,238,0.2)]')}>
      <div className="flex items-start gap-4">
        <button type="button" onClick={(e) => openUserCardWithEvent(comment.userId, e)} className="mt-0.5 shrink-0 transition-transform hover:scale-105">
          <UserAvatar src={comment.userPhoto || undefined} alt={comment.userName} size="sm" effectClass={comment.activeAvatarEffect} />
        </button>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-xs font-black uppercase tracking-widest text-orange-500">
                <button type="button" onClick={(e) => openUserCardWithEvent(comment.userId, e)} className={cn(comment.activeNickEffect ? `nick ${comment.activeNickEffect}` : 'text-white/90', 'hover:text-orange-400 transition-colors')}>{comment.userName}</button>
              </h4>
              {formatDisplayRoles(comment.userRoles).map((role) => (
                <span key={role} className="rounded border border-orange-600/30 bg-orange-600/10 px-1.5 py-0.5 text-[8px] font-black uppercase text-orange-400">
                  {role}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              {comment.replyToUserName ? (
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-orange-500/20 bg-orange-500/10 text-orange-400">
                  <CornerDownRight size={10} />
                  </span>
                <button
                  type="button"
                  onClick={(event) => comment.replyToUserId && openUserCardWithEvent(comment.replyToUserId, event)}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-orange-500/20 bg-orange-500/10 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] text-orange-300 transition-colors hover:border-orange-400/40 hover:bg-orange-500/15 hover:text-orange-200"
                >
                  <span className="truncate">@{comment.replyToUserName}</span>
                </button>
                </div>
              ) : <span />}
            </div>
            <ExpandableCommentText comment={comment} />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button type="button" onClick={() => onLike(comment.id)} className={cn('flex items-center gap-1 text-[10px] font-black uppercase tracking-widest transition-colors', isLiked ? 'text-orange-500' : 'text-white/40 hover:text-white')}>
              <ThumbsUp size={14} className={isLiked ? 'fill-orange-500' : ''} />
              {comment.likes || 0}
            </button>
            <button type="button" onClick={() => onDislike(comment.id)} className={cn('flex items-center gap-1 text-[10px] font-black uppercase tracking-widest transition-colors', isDisliked ? 'text-red-500' : 'text-white/40 hover:text-white')}>
              <ThumbsDown size={14} className={isDisliked ? 'fill-red-500' : ''} />
              {comment.dislikes || 0}
            </button>
            <button type="button" onClick={() => setReplyTo(replyTo === comment.id ? null : comment.id, replyTo === comment.id ? null : comment.userName)} className="ml-8 flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-white/40 transition-colors hover:text-white">
              <Reply size={14} />
              Yanitla
            </button>
            <button type="button" onClick={() => onReport(comment.id)} className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-white/40 transition-colors hover:text-red-500">
              <Flag size={14} />
              Bildir
            </button>
            {currentUserId === comment.userId && (
              <button type="button" onClick={() => onDelete(comment.id)} className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-white/35 transition-colors hover:text-red-500">
                <Trash2 size={14} />
                Sil
              </button>
            )}
            {currentUserIsAdmin && currentUserId !== comment.userId && (
              <button type="button" onClick={() => onAdminModerate(comment.id)} className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-white/35 transition-colors hover:text-red-500">
                <Trash2 size={14} />
                Sil
              </button>
            )}
            <div className="ml-8 text-[10px] font-bold uppercase text-white/30">{new Date(comment.createdAt).toLocaleString('tr-TR')}</div>
          </div>

          {replyTo === comment.id && (
            <form onSubmit={(event) => onSubmit(event, comment.id)} className="mt-3 flex gap-2">
              <div className="flex flex-1 gap-2 flex-col">
                {replyTargetName && (
                  <div className="px-1 text-[9px] font-black uppercase tracking-[0.18em] text-orange-400">
                    Yanitlanan: @{replyTargetName}
                  </div>
                )}
                <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
                  <TextEditorToolbar textareaRef={replyRef} value={replyComment} onChange={setReplyComment} />
                  <textarea
                    ref={replyRef}
                    autoFocus
                    value={replyComment}
                    onChange={(event) => setReplyComment(event.target.value)}
                    placeholder="Yanitini yaz..."
                    className="w-full border-none bg-transparent px-4 py-2 text-xs outline-none focus:ring-0"
                    rows={2}
                    maxLength={maxCommentLength}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">
                    {replyComment.length}/{maxCommentLength}
                  </div>
                  <button type="button" onClick={insertSpoiler} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.18em] text-white/55 transition-colors hover:border-orange-500/30 hover:text-orange-300">
                    Spoiler Ekle
                  </button>
                  <div className="flex justify-end gap-2">
                    <EmojiStickerPicker onSelect={(val) => insertWrappedText(replyRef.current, replyComment, setReplyComment, val)} />
                    <button type="submit" className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white transition-colors hover:bg-orange-700">
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {replies.map((reply) => (
        <CommentItem
          key={reply.id}
          comment={reply}
          replies={[]}
          isReply
          replyTo={replyTo}
          replyTargetName={replyTargetName}
          replyComment={replyComment}
          currentUserId={currentUserId}
          currentUserIsAdmin={currentUserIsAdmin}
          setReplyTo={setReplyTo}
          setReplyComment={setReplyComment}
          onSubmit={onSubmit}
          onLike={onLike}
          onDislike={onDislike}
          onReport={onReport}
          onDelete={onDelete}
          onAdminModerate={onAdminModerate}
          highlightedCommentId={highlightedCommentId}
        />
      ))}
    </div>
  );
};

const sortCommentItems = (items: Comment[], sortOrder: 'popular' | 'newest' | 'oldest') => {
  return [...items].sort((a, b) => {
    const likeA = Number(a.likes || 0);
    const likeB = Number(b.likes || 0);
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();

    if (sortOrder === 'newest') return timeB - timeA;
    if (sortOrder === 'oldest') return timeA - timeB;

    const aHasLikes = likeA > 0;
    const bHasLikes = likeB > 0;
    if (aHasLikes && bHasLikes) {
      if (likeA !== likeB) return likeB - likeA;
      return timeA - timeB;
    }
    if (aHasLikes !== bHasLikes) return aHasLikes ? -1 : 1;
    return timeA - timeB;
  });
};

export default function CommentSection({ seriesId, chapterId, seriesType }: { seriesId: string; chapterId: string; seriesType: 'manga' | 'novel' }) {
  const { user } = useSession();
  const { confirm } = useConfirm();
  const location = useLocation();
  const navigate = useNavigate();
  const [comments, setComments] = useState<Comment[]>([]);
  const [mainComment, setMainComment] = useState('');
  const [replyComment, setReplyComment] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyTargetName, setReplyTargetName] = useState<string | null>(null);
  const [canWriteLongComment, setCanWriteLongComment] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sortOrder, setSortOrder] = useState<'popular' | 'newest' | 'oldest'>('popular');
  const [reportModal, setReportModal] = useState<{ isOpen: boolean; commentId: string | null }>({ isOpen: false, commentId: null });
  const [highlightedCommentId, setHighlightedCommentId] = useState<string | null>(null);
  const mainTextareaRef = useRef<HTMLTextAreaElement>(null);
  const insertMainSpoiler = () => {
    insertWrappedText(mainTextareaRef.current, mainComment, setMainComment, '||', '||');
  };

  const loadComments = async () => {
    setLoading(true);
    try {
      const response = await api.getComments(chapterId);
      setComments(response.items);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadComments();
  }, [chapterId]);

  useEffect(() => {
    if (!user) {
      setCanWriteLongComment(false);
      return;
    }

    let cancelled = false;
    api.getMyHistory()
      .then((response) => {
        if (cancelled) return;
        const hasReadThisChapter = response.items.some((entry) => entry.chapterId === chapterId && entry.seriesId === seriesId);
        setCanWriteLongComment(hasReadThisChapter);
      })
      .catch(() => {
        if (!cancelled) setCanWriteLongComment(false);
      });

    return () => {
      cancelled = true;
    };
  }, [chapterId, seriesId, user]);

  useEffect(() => {
    const targetId = location.hash.startsWith('#comment-') ? location.hash.replace('#comment-', '') : '';
    if (!targetId) return;
    setHighlightedCommentId(targetId);
    const targetElement = document.getElementById(`comment-${targetId}`);
    if (targetElement) {
      window.requestAnimationFrame(() => {
        targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    const timer = window.setTimeout(() => setHighlightedCommentId(null), 4000);
    return () => window.clearTimeout(timer);
  }, [location.hash, comments.length]);

  const handleSubmit = async (event: FormEvent, targetId?: string) => {
    event.preventDefault();
    const isReplySubmit = Boolean(targetId);
    const sourceText = isReplySubmit ? replyComment : mainComment;
    const maxCommentLength = canWriteLongComment ? EXTENDED_COMMENT_LIMIT : DEFAULT_COMMENT_LIMIT;
    if (!user || !sourceText.trim()) return;
    if (sourceText.trim().length > maxCommentLength) {
      toast.error(`Yorum en fazla ${maxCommentLength} karakter olabilir.`);
      return;
    }
    try {
      const targetComment = targetId ? comments.find((comment) => comment.id === targetId) : undefined;
      const rootParentId = targetComment?.parentId || targetComment?.id || null;
      const response = await api.createComment({
        seriesId,
        chapterId,
        text: sourceText.trim(),
        parentId: targetComment?.id || null,
      });
      const createdComment = {
        ...response.comment,
        parentId: response.comment.parentId || rootParentId || undefined,
        replyToUserId: response.comment.replyToUserId ?? targetComment?.userId ?? null,
        replyToUserName: response.comment.replyToUserName ?? targetComment?.userName ?? null,
      };
      setComments((current) => [createdComment, ...current]);
      if (isReplySubmit) {
        setReplyComment('');
        setReplyTo(null);
        setReplyTargetName(null);
      } else {
        setMainComment('');
      }
      toast.success('Yorum gonderildi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Yorum gonderilemedi.');
    }
  };

  const handleLike = async (commentId: string) => {
    if (!user) {
      toast.error('Yorumlara oy vermek icin giris yapmalisin.');
      return;
    }
    const target = comments.find((comment) => comment.id === commentId);
    if (!target) return;
    const isLiked = target.likedBy.includes(user.uid);
    const isDisliked = target.dislikedBy.includes(user.uid);
    setComments((current) =>
      current.map((comment) =>
        comment.id !== commentId
          ? comment
          : {
              ...comment,
              likes: isLiked ? Math.max(0, comment.likes - 1) : comment.likes + 1,
              dislikes: isDisliked ? Math.max(0, comment.dislikes - 1) : comment.dislikes,
              likedBy: isLiked ? comment.likedBy.filter((id) => id !== user.uid) : [...comment.likedBy, user.uid],
              dislikedBy: isDisliked ? comment.dislikedBy.filter((id) => id !== user.uid) : comment.dislikedBy,
            },
      ),
    );
    try {
      const response = await api.voteComment(commentId, 'like');
      setComments((current) => current.map((comment) => (comment.id === commentId ? response.comment : comment)));
    } catch {
      await loadComments();
    }
  };

  const handleDislike = async (commentId: string) => {
    if (!user) {
      toast.error('Yorumlara oy vermek icin giris yapmalisin.');
      return;
    }
    const target = comments.find((comment) => comment.id === commentId);
    if (!target) return;
    const isLiked = target.likedBy.includes(user.uid);
    const isDisliked = target.dislikedBy.includes(user.uid);
    setComments((current) =>
      current.map((comment) =>
        comment.id !== commentId
          ? comment
          : {
              ...comment,
              dislikes: isDisliked ? Math.max(0, comment.dislikes - 1) : comment.dislikes + 1,
              likes: isLiked ? Math.max(0, comment.likes - 1) : comment.likes,
              dislikedBy: isDisliked ? comment.dislikedBy.filter((id) => id !== user.uid) : [...comment.dislikedBy, user.uid],
              likedBy: isLiked ? comment.likedBy.filter((id) => id !== user.uid) : comment.likedBy,
            },
      ),
    );
    try {
      const response = await api.voteComment(commentId, 'dislike');
      setComments((current) => current.map((comment) => (comment.id === commentId ? response.comment : comment)));
    } catch {
      await loadComments();
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      const isConfirmed = await confirm('Bu yorumu silmek istiyor musun?');
      if (!isConfirmed) return;
      await api.deleteComment(commentId);
      await loadComments();
      if (replyTo === commentId) {
        setReplyTo(null);
        setReplyTargetName(null);
        setReplyComment('');
      }
      toast.success('Yorum silindi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Yorum silinemedi.');
    }
  };

  const handleAdminModerate = (commentId: string) => {
    navigate(`/admin/comments/${commentId}`);
  };

  const rootComments = comments.filter((comment) => !comment.parentId);
  const sortedRootComments = sortCommentItems(rootComments, sortOrder);
  const commentPlaceholder =
    seriesType === 'novel'
      ? 'Bu bolum hakkindaki fikirleriniz neler? Yazarlari yorum yaparak tesvik edin! (Lutfen spoiler vermeyin veya spoiler tagi kullanin.)'
      : 'Bu bolum hakkindaki fikirleriniz neler? (Lutfen spoiler vermeyin veya spoiler tagi kullanin.)';
  const maxCommentLength = canWriteLongComment ? EXTENDED_COMMENT_LIMIT : DEFAULT_COMMENT_LIMIT;

  return (
    <div className="space-y-8">
      <div className="border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <MessageSquare className="text-orange-600" size={24} />
          <h2 className="text-2xl font-black uppercase tracking-tighter italic">Yorumlar</h2>
          <span className="text-sm font-mono text-white/30">({comments.length})</span>
        </div>
      </div>

      {user ? (
        <form onSubmit={(event) => handleSubmit(event)} className="flex gap-4 rounded-3xl border border-white/10 bg-white/5 p-6">
          <UserAvatar src={user.photoURL || undefined} alt={user.displayName} size="md" />
          <div className="flex-1 space-y-4">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
              <TextEditorToolbar textareaRef={mainTextareaRef} value={mainComment} onChange={setMainComment} />
              <textarea
                ref={mainTextareaRef}
                value={mainComment}
                onChange={(event) => setMainComment(event.target.value)}
                placeholder={commentPlaceholder}
                className="w-full resize-none border-none bg-transparent px-4 py-3 text-sm outline-none focus:ring-0"
                rows={3}
                maxLength={maxCommentLength}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">
                {mainComment.length}/{maxCommentLength}
              </div>
              <button type="button" onClick={insertMainSpoiler} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.18em] text-white/55 transition-colors hover:border-orange-500/30 hover:text-orange-300">
                Spoiler Ekle
              </button>
              <div className="flex justify-end gap-3">
                <EmojiStickerPicker onSelect={(val) => insertWrappedText(mainTextareaRef.current, mainComment, setMainComment, val)} />
                <button type="submit" className="flex items-center gap-2 rounded-full bg-orange-600 px-8 py-2 text-xs font-black uppercase tracking-widest text-white transition-all hover:bg-orange-700">
                  <Send size={14} />
                  Yorum Gonder
                </button>
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="rounded-3xl border border-dashed border-white/10 bg-white/5 p-8 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-white/40">Yorum yapmak icin giris yapmalisin.</p>
        </div>
      )}

      <div className="flex justify-end">
        <div className="flex flex-wrap items-center gap-1 rounded-full bg-white/5 p-1">
        <button onClick={() => setSortOrder('popular')} type="button" className={cn("rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-colors", sortOrder === 'popular' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white')}>En Begenilen</button>
        <button onClick={() => setSortOrder('oldest')} type="button" className={cn("rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-colors", sortOrder === 'oldest' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white')}>En Eski</button>
        <button onClick={() => setSortOrder('newest')} type="button" className={cn("rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-colors", sortOrder === 'newest' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white')}>En Yeni</button>
        </div>
      </div>

      <div className="space-y-4">
        {loading && <div className="py-8 text-center text-sm text-white/40">Yorumlar yukleniyor...</div>}
        {!loading && sortedRootComments.length === 0 && <div className="rounded-3xl border border-dashed border-white/10 bg-white/5 p-8 text-center text-sm text-white/40">Henuz yorum yapilmamis.</div>}
        {sortedRootComments.map((comment) => (
          <CommentItem
            key={comment.id}
            comment={comment}
            replies={sortCommentItems(comments.filter((reply) => reply.parentId === comment.id), 'oldest')}
            replyTo={replyTo}
            replyTargetName={replyTargetName}
            replyComment={replyComment}
            currentUserId={user?.uid}
            currentUserIsAdmin={Boolean(user?.roles.includes('admin'))}
            maxCommentLength={maxCommentLength}
            setReplyTo={(value, targetName) => {
              setReplyTo(value);
              setReplyTargetName(value ? targetName || null : null);
            }}
            setReplyComment={setReplyComment}
            onSubmit={handleSubmit}
            onLike={handleLike}
            onDislike={handleDislike}
            onReport={(commentId) => setReportModal({ isOpen: true, commentId })}
            onDelete={handleDelete}
            onAdminModerate={handleAdminModerate}
            highlightedCommentId={highlightedCommentId}
          />
        ))}
      </div>

      <ReportModal isOpen={reportModal.isOpen} onClose={() => setReportModal({ isOpen: false, commentId: null })} targetId={reportModal.commentId || ''} targetType="comment" seriesId={seriesId} chapterId={chapterId} />
    </div>
  );
}
