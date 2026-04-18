import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Flag, Image as ImageIcon, MessageSquare, Reply, Send, ThumbsDown, ThumbsUp, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import EmojiStickerPicker from '../components/EmojiStickerPicker';
import ReportModal from '../components/ReportModal';
import TextEditorToolbar from '../components/TextEditorToolbar';
import UserAvatar from '../components/UserAvatar';
import { openUserCardWithEvent } from '../components/UserCardModal';
import { api } from '../lib/api';
import { uploadImage } from '../lib/uploadService';
import { useSession } from '../lib/useSession';
import { cn } from '../lib/utils';
import { renderTextWithCosmetics } from '../lib/textRenderer';
import type { Post, PostComment } from '../types';
import { useConfirm } from '../components/ConfirmContext';

type FeedFilter = 'all' | 'following';
type ReportState =
  | { isOpen: false; targetId: ''; targetType: 'post'; postId?: undefined }
  | { isOpen: true; targetId: string; targetType: 'post' | 'post_comment'; postId?: string };

export default function Feed() {
  const { user } = useSession();
  const { confirm } = useConfirm();
  const location = useLocation();
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [posts, setPosts] = useState<Post[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, PostComment[]>>({});
  const [openPosts, setOpenPosts] = useState<string[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadingComments, setLoadingComments] = useState<Record<string, boolean>>({});
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostImageUrl, setNewPostImageUrl] = useState<string | null>(null);
  const [newPostImagePreview, setNewPostImagePreview] = useState<string | null>(null);
  const [newPostGifUrl, setNewPostGifUrl] = useState<string | null>(null);
  const [creatingPost, setCreatingPost] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyTargets, setReplyTargets] = useState<Record<string, { id: string; userId: string; userName: string } | null>>({});
  const [submittingCommentFor, setSubmittingCommentFor] = useState<string | null>(null);
  const [reportState, setReportState] = useState<ReportState>({ isOpen: false, targetId: '', targetType: 'post' });
  const postTextareaRef = useRef<HTMLTextAreaElement>(null);
  const postImageInputRef = useRef<HTMLInputElement>(null);
  const commentTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const fetchFeed = async () => {
    setLoadingPosts(true);
    try {
      const { posts: fetchedPosts } = await api.getFeed(filter);
      setPosts(fetchedPosts);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Akis yuklenemedi.');
    } finally {
      setLoadingPosts(false);
    }
  };

  useEffect(() => {
    void fetchFeed();
  }, [filter]);

  const lastScrolledTarget = useRef<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const targetPostId = params.get('post');
    const targetCommentId = params.get('comment');
    if (!targetPostId) {
      lastScrolledTarget.current = null;
      return;
    }

    const currentTarget = `${targetPostId}:${targetCommentId || ''}`;
    if (lastScrolledTarget.current === currentTarget) return;

    const ensureCommentsAndScroll = async () => {
      // If categories/posts are not loaded, wait
      if (loadingPosts || posts.length === 0) return;

      if (!openPosts.includes(targetPostId)) {
        setOpenPosts((current) => [...current, targetPostId]);
      }
      if (!commentsByPost[targetPostId]) {
        setLoadingComments((current) => ({ ...current, [targetPostId]: true }));
        try {
          const response = await api.getPostComments(targetPostId);
          setCommentsByPost((current) => ({ ...current, [targetPostId]: response.items }));
        } finally {
          setLoadingComments((current) => ({ ...current, [targetPostId]: false }));
        }
      }

      window.setTimeout(() => {
        const targetId = targetCommentId ? `post-comment-${targetCommentId}` : `post-${targetPostId}`;
        const element = document.getElementById(targetId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          lastScrolledTarget.current = currentTarget;
        }
      }, 300);
    };

    void ensureCommentsAndScroll();
  }, [commentsByPost, location.search, openPosts, loadingPosts, posts.length]);

  const handleFilterChange = (nextFilter: FeedFilter) => {
    if (nextFilter === 'following' && !user) {
      toast.error('Takip akisina bakmak icin giris yapmalisin.');
      return;
    }
    setFilter(nextFilter);
  };

  const syncPost = (nextPost: Post) => {
    setPosts((current) => current.map((item) => (item.id === nextPost.id ? nextPost : item)));
  };

  const handlePostImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const previewUrl = URL.createObjectURL(file);
      setNewPostImagePreview(previewUrl);
      const result = await uploadImage(file, 'uploads');
      setNewPostImageUrl(result.fileUrl);
      toast.success('Gorsel hazir.');
    } catch (error) {
      setNewPostImageUrl(null);
      setNewPostImagePreview(null);
      toast.error(error instanceof Error ? error.message : 'Gorsel yuklenemedi.');
    } finally {
      event.target.value = '';
    }
  };

  const clearPostImage = () => {
    if (newPostImagePreview) URL.revokeObjectURL(newPostImagePreview);
    setNewPostImagePreview(null);
    setNewPostImageUrl(null);
  };

  const handleCreatePost = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) {
      toast.error('Paylasim yapmak icin giris yapmalisin.');
      return;
    }
    const content = [newPostContent.trim(), newPostGifUrl].filter(Boolean).join(' ').trim();
    if (!content) {
      toast.error('Gonderi bos olamaz.');
      return;
    }
    setCreatingPost(true);
    try {
      await api.createPost(content, newPostImageUrl || undefined);
      setNewPostContent('');
      setNewPostGifUrl(null);
      clearPostImage();
      toast.success('Gonderi paylasildi.');
      await fetchFeed();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gonderi paylasilamadi.');
    } finally {
      setCreatingPost(false);
    }
  };

  const handleComposerAssetSelect = (type: 'emoji' | 'sticker' | 'gif', value: string) => {
    if (type === 'gif') {
      setNewPostGifUrl(value);
    } else if (type === 'emoji') {
      if (postTextareaRef.current) {
        const start = postTextareaRef.current.selectionStart;
        const end = postTextareaRef.current.selectionEnd;
        const text = postTextareaRef.current.value;
        const before = text.substring(0, start);
        const after = text.substring(end);
        const newValue = before + value + after;
        
        setNewPostContent(newValue);
        
        requestAnimationFrame(() => {
          if (postTextareaRef.current) {
            postTextareaRef.current.focus();
            const newPos = start + value.length;
            postTextareaRef.current.setSelectionRange(newPos, newPos);
          }
        });
      } else {
        setNewPostContent((prev) => prev + value);
      }
    }
  };

  const toggleComments = async (postId: string) => {
    const isOpen = openPosts.includes(postId);
    setOpenPosts((current) => (isOpen ? current.filter((id) => id !== postId) : [...current, postId]));
    if (!isOpen && !commentsByPost[postId]) {
      setLoadingComments((current) => ({ ...current, [postId]: true }));
      try {
        const response = await api.getPostComments(postId);
        setCommentsByPost((current) => ({ ...current, [postId]: response.items }));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Yorumlar yuklenemedi.');
      } finally {
        setLoadingComments((current) => ({ ...current, [postId]: false }));
      }
    }
  };

  const handleVotePost = async (post: Post, mode: 'like' | 'dislike') => {
    if (!user) {
      toast.error('Oy vermek icin giris yapmalisin.');
      return;
    }
    try {
      const response = await api.votePost(post.id, mode);
      syncPost(response.post);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Oy guncellenemedi.');
    }
  };

  const handleDeletePost = async (postId: string) => {
    const isConfirmed = await confirm('Bu gonderi silinsin mi?');
    if (!isConfirmed) return;
    try {
      await api.deletePost(postId);
      setPosts((current) => current.filter((item) => item.id !== postId));
      setCommentsByPost((current) => {
        const next = { ...current };
        delete next[postId];
        return next;
      });
      toast.success('Gonderi silindi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gonderi silinemedi.');
    }
  };

  const handleSubmitComment = async (postId: string) => {
    if (!user) {
      toast.error('Yorum yapmak icin giris yapmalisin.');
      return;
    }
    const content = String(commentDrafts[postId] || '').trim();
    if (!content) {
      toast.error('Yorum bos olamaz.');
      return;
    }
    setSubmittingCommentFor(postId);
    try {
      const replyTarget = replyTargets[postId];
      const response = await api.createPostComment(postId, {
        content,
        parentId: replyTarget?.id,
        replyToUserId: replyTarget?.userId,
        replyToUserName: replyTarget?.userName,
      });
      setCommentsByPost((current) => ({ ...current, [postId]: [...(current[postId] || []), response.comment] }));
      setPosts((current) => current.map((item) => (item.id === postId ? { ...item, commentCount: item.commentCount + 1 } : item)));
      setCommentDrafts((current) => ({ ...current, [postId]: '' }));
      setReplyTargets((current) => ({ ...current, [postId]: null }));
      toast.success('Yorum gonderildi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Yorum gonderilemedi.');
    } finally {
      setSubmittingCommentFor(null);
    }
  };

  const handleVoteComment = async (postId: string, commentId: string, mode: 'like' | 'dislike') => {
    if (!user) {
      toast.error('Oy vermek icin giris yapmalisin.');
      return;
    }
    try {
      const response = await api.votePostComment(commentId, mode);
      setCommentsByPost((current) => ({
        ...current,
        [postId]: (current[postId] || []).map((item) => (item.id === commentId ? response.comment : item)),
      }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Yorum oyu guncellenemedi.');
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    const isConfirmed = await confirm('Bu yorum silinsin mi?');
    if (!isConfirmed) return;
    try {
      await api.deletePostComment(commentId);
      const deleting = commentsByPost[postId]?.find((item) => item.id === commentId);
      const removedCount = deleting ? 1 + (commentsByPost[postId] || []).filter((item) => item.parentId === commentId).length : 1;
      setCommentsByPost((current) => ({
        ...current,
        [postId]: (current[postId] || []).filter((item) => item.id !== commentId && item.parentId !== commentId),
      }));
      setPosts((current) => current.map((item) => (item.id === postId ? { ...item, commentCount: Math.max(0, item.commentCount - removedCount) } : item)));
      toast.success('Yorum silindi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Yorum silinemedi.');
    }
  };

  const renderCommentThread = (post: Post, comment: PostComment) => {
    const replies = (commentsByPost[post.id] || []).filter((item) => item.parentId === comment.id);
    return (
      <div id={`post-comment-${comment.id}`} key={comment.id} className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-4">
        <div className="flex gap-3">
          <button type="button" onClick={(event) => openUserCardWithEvent(comment.userId, event)} className="shrink-0">
            <UserAvatar src={comment.userPhoto} effectClass={comment.activeAvatarEffect} size="sm" className="h-8 w-8" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <button type="button" onClick={(event) => openUserCardWithEvent(comment.userId, event)} className={cn('text-[11px] font-black uppercase tracking-widest hover:underline', comment.activeNickEffect ? `nick-effect ${comment.activeNickEffect}` : 'text-white')}>
                {comment.userName}
              </button>
              <span className="text-[10px] font-bold uppercase tracking-widest text-white/25">
                {new Date(comment.createdAt).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <div className={cn('mt-2 whitespace-pre-wrap break-words text-sm leading-7', comment.activeTextEffect || 'text-white/78')}>
              {comment.replyToUserName ? <span className="mr-2 text-orange-300">@{comment.replyToUserName}</span> : null}
              {renderTextWithCosmetics(comment.content)}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-[10px] font-black uppercase tracking-widest text-white/45">
              <button type="button" onClick={() => void handleVoteComment(post.id, comment.id, 'like')} className={cn('flex items-center gap-1.5 transition-colors hover:text-orange-400', comment.likedBy.includes(user?.uid || '') && 'text-orange-400')}>
                <ThumbsUp size={13} /> {comment.likes}
              </button>
              <button type="button" onClick={() => void handleVoteComment(post.id, comment.id, 'dislike')} className={cn('flex items-center gap-1.5 transition-colors hover:text-red-400', comment.dislikedBy.includes(user?.uid || '') && 'text-red-400')}>
                <ThumbsDown size={13} /> {comment.dislikes}
              </button>
              <button
                type="button"
                onClick={() => {
                  setReplyTargets((current) => ({ ...current, [post.id]: { id: comment.id, userId: comment.userId, userName: comment.userName } }));
                  commentTextareaRefs.current[post.id]?.focus();
                }}
                className="flex items-center gap-1.5 transition-colors hover:text-cyan-300"
              >
                <Reply size={13} /> Yanitla
              </button>
              <button type="button" onClick={() => setReportState({ isOpen: true, targetId: comment.id, targetType: 'post_comment', postId: post.id })} className="flex items-center gap-1.5 transition-colors hover:text-orange-300">
                <Flag size={13} /> Bildir
              </button>
              {(user?.uid === comment.userId || user?.roles.includes('admin')) && (
                <button type="button" onClick={() => void handleDeleteComment(post.id, comment.id)} className="flex items-center gap-1.5 transition-colors hover:text-red-300">
                  <Trash2 size={13} /> Sil
                </button>
              )}
            </div>
            {replies.length > 0 && (
              <div className="mt-4 space-y-3 border-l border-white/10 pl-4">
                {replies.map((reply) => renderCommentThread(post, reply))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const visibleRootsByPost = useMemo(() => {
    const entries = Object.entries(commentsByPost) as Array<[string, PostComment[]]>;
    return Object.fromEntries(entries.map(([postId, items]) => [postId, items.filter((item) => !item.parentId)])) as Record<string, PostComment[]>;
  }, [commentsByPost]);

  return (
    <div className="page-shell-content">
      <div className="page-shell-narrow px-1 py-8 sm:px-0">
      <div className="mb-8 flex flex-col gap-4">
        <h1 className="text-3xl font-black uppercase tracking-tighter italic text-orange-500">Meydan</h1>
        <div className="flex w-fit gap-2 rounded-2xl bg-white/5 p-1">
          <button type="button" onClick={() => handleFilterChange('all')} className={cn('rounded-xl px-6 py-2 text-xs font-black uppercase tracking-widest transition-all', filter === 'all' ? 'bg-orange-600 text-white' : 'text-white/50 hover:text-white')}>
            Genel Akis
          </button>
          <button type="button" onClick={() => handleFilterChange('following')} className={cn('rounded-xl px-6 py-2 text-xs font-black uppercase tracking-widest transition-all', filter === 'following' ? 'bg-orange-600 text-white' : 'text-white/50 hover:text-white')}>
            Takip Ettiklerim
          </button>
        </div>
      </div>

      {user && (
        <form onSubmit={handleCreatePost} className="mb-8 rounded-3xl border border-white/10 bg-white/[0.02] p-6 shadow-2xl">
          <div className="flex gap-4">
            <button type="button" onClick={(event) => openUserCardWithEvent(user.uid, event)}>
              <UserAvatar src={user.photoURL} effectClass={user.activeAvatarEffect} size="md" />
            </button>
            <div className="flex-1 space-y-4">
              <div className="overflow-hidden rounded-2xl border border-white/5 bg-black/50">
                <TextEditorToolbar textareaRef={postTextareaRef} value={newPostContent} onChange={setNewPostContent} />
                <textarea
                  ref={postTextareaRef}
                  value={newPostContent}
                  onChange={(event) => setNewPostContent(event.target.value)}
                  placeholder="Ne dusunuyorsun?"
                  className="w-full min-h-[110px] resize-none border-none bg-transparent px-4 py-3 text-sm outline-none"
                />
              </div>
              {(newPostGifUrl || newPostImagePreview) && (
                <div className="flex flex-wrap items-start gap-3">
                  {newPostGifUrl ? (
                    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                      <img src={newPostGifUrl} alt="Secili gif" className="h-24 w-24 object-contain" />
                      <button type="button" onClick={() => setNewPostGifUrl(null)} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white">
                        <X size={14} />
                      </button>
                    </div>
                  ) : null}
                </div>
              )}
              {newPostImagePreview && (
                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                  <img src={newPostImagePreview} alt="Paylasim onizleme" className="max-h-[22rem] w-full object-cover" />
                  <button type="button" onClick={clearPostImage} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white">
                    <X size={16} />
                  </button>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => postImageInputRef.current?.click()} className="hidden h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-white/40 transition-colors hover:bg-white/10 hover:text-orange-400" title="Gorsel Ekle">
                    <ImageIcon size={20} />
                  </button>
                  <input ref={postImageInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => void handlePostImageChange(event)} />
                  <EmojiStickerPicker mode="emoji" onSelect={handleComposerAssetSelect} />
                  <EmojiStickerPicker mode="gif" onSelect={handleComposerAssetSelect} />
                </div>
                <button type="submit" disabled={creatingPost || ![newPostContent.trim(), newPostGifUrl].some(Boolean)} className="flex items-center gap-2 rounded-full bg-orange-600 px-6 py-2 text-xs font-black uppercase tracking-widest text-white disabled:opacity-50">
                  <Send size={14} /> {creatingPost ? 'Paylasiliyor...' : 'Paylas'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      <div className="space-y-6">
        {loadingPosts ? (
          <div className="py-20 text-center text-white/40">Akis guncelleniyor...</div>
        ) : posts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/10 py-20 text-center text-white/40">Burada henuz bir gonderi yok.</div>
        ) : (
          posts.map((post) => {
            const commentsOpen = openPosts.includes(post.id);
            const postComments = commentsByPost[post.id] || [];
            const rootComments = visibleRootsByPost[post.id] || [];
            const replyTarget = replyTargets[post.id];
            return (
              <div id={`post-${post.id}`} key={post.id} className="rounded-3xl border border-white/10 bg-white/5 p-5 transition-colors hover:bg-white/[0.07]">
                <div className="flex gap-4">
                  <button type="button" onClick={(event) => openUserCardWithEvent(post.userId, event)} className="shrink-0 pt-1">
                    <UserAvatar src={post.userPhoto} effectClass={post.activeAvatarEffect} size="md" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button type="button" onClick={(event) => openUserCardWithEvent(post.userId, event)} className={cn('text-xs font-black uppercase tracking-widest hover:underline', post.activeNickEffect ? `nick-effect ${post.activeNickEffect}` : 'text-white')}>
                          {post.userName}
                        </button>
                        {(post.userRoles || []).map((role) => (
                          <span key={role} className="rounded-full border border-orange-500/20 bg-orange-600/20 px-2 py-0.5 text-[8px] font-black uppercase text-orange-400">
                            {role}
                          </span>
                        ))}
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                        {new Date(post.createdAt).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className={cn('whitespace-pre-wrap break-words text-sm leading-relaxed', post.activeTextEffect || 'text-white/80')}>
                      {renderTextWithCosmetics(post.content)}
                    </div>

                    {post.attachmentUrl && (
                      <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-black/50">
                        <img src={post.attachmentUrl} alt="Gonderi" className="w-full max-h-[420px] object-cover" loading="lazy" />
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-white/5 pt-3 text-[11px] font-black uppercase text-white/40">
                      <button type="button" onClick={() => void handleVotePost(post, 'like')} className={cn('flex items-center gap-1.5 transition-colors hover:text-orange-500', post.likedBy.includes(user?.uid || '') && 'text-orange-400')}>
                        <ThumbsUp size={16} /> {post.likes}
                      </button>
                      <button type="button" onClick={() => void handleVotePost(post, 'dislike')} className={cn('flex items-center gap-1.5 transition-colors hover:text-red-500', post.dislikedBy.includes(user?.uid || '') && 'text-red-400')}>
                        <ThumbsDown size={16} /> {post.dislikes}
                      </button>
                      <button type="button" onClick={() => void toggleComments(post.id)} className={cn('flex items-center gap-1.5 transition-colors hover:text-cyan-400', commentsOpen && 'text-cyan-300')}>
                        <MessageSquare size={16} /> {post.commentCount} Yorum
                      </button>
                      <button type="button" onClick={() => setReportState({ isOpen: true, targetId: post.id, targetType: 'post' })} className="flex items-center gap-1.5 transition-colors hover:text-orange-300">
                        <Flag size={16} /> Bildir
                      </button>
                      {(user?.uid === post.userId || user?.roles.includes('admin')) && (
                        <button type="button" onClick={() => void handleDeletePost(post.id)} className="flex items-center gap-1.5 transition-colors hover:text-red-300">
                          <Trash2 size={16} /> Sil
                        </button>
                      )}
                    </div>

                    {commentsOpen && (
                      <div className="mt-5 space-y-4 rounded-2xl border border-white/10 bg-black/20 p-4">
                        {replyTarget && (
                          <div className="flex items-center justify-between rounded-2xl border border-cyan-500/20 bg-cyan-500/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-cyan-200">
                            <span>@{replyTarget.userName} kullanicisina yanit yaziyorsun</span>
                            <button type="button" onClick={() => setReplyTargets((current) => ({ ...current, [post.id]: null }))} className="text-white/70">
                              <X size={14} />
                            </button>
                          </div>
                        )}
                        <div className="overflow-hidden rounded-2xl border border-white/5 bg-black/40">
                          <TextEditorToolbar
                            textareaRef={{ current: commentTextareaRefs.current[post.id] } as React.RefObject<HTMLTextAreaElement>}
                            value={commentDrafts[post.id] || ''}
                            onChange={(value) => setCommentDrafts((current) => ({ ...current, [post.id]: value }))}
                          />
                          <textarea
                            ref={(element) => {
                              commentTextareaRefs.current[post.id] = element;
                            }}
                            value={commentDrafts[post.id] || ''}
                            onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))}
                            placeholder="Yorumunu yaz..."
                            className="w-full min-h-[84px] resize-none border-none bg-transparent px-4 py-3 text-sm outline-none"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <EmojiStickerPicker onSelect={(value, type) => {
                            if (type === 'emoji') {
                              setCommentDrafts(prev => ({ ...prev, [post.id]: (prev[post.id] || '') + value }));
                              window.setTimeout(() => commentTextareaRefs.current[post.id]?.focus(), 0);
                            } else {
                              setCommentDrafts(prev => ({ ...prev, [post.id]: (prev[post.id] || '') + ' ' + value }));
                            }
                          }} />
                          <button type="button" onClick={() => void handleSubmitComment(post.id)} disabled={submittingCommentFor === post.id} className="flex items-center gap-2 rounded-full bg-orange-600 px-5 py-2 text-[11px] font-black uppercase tracking-widest text-white disabled:opacity-50">
                            <Send size={14} /> {submittingCommentFor === post.id ? 'Gonderiliyor...' : 'Yorum Yap'}
                          </button>
                        </div>

                        {loadingComments[post.id] ? (
                          <div className="py-6 text-center text-sm text-white/35">Yorumlar yukleniyor...</div>
                        ) : rootComments.length === 0 ? (
                          <div className="py-6 text-center text-sm text-white/35">Henuz yorum yok. Ilk yorumu sen yaz.</div>
                        ) : (
                          <div className="space-y-3">
                            {rootComments.map((comment) => renderCommentThread(post, comment))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ReportModal
        isOpen={reportState.isOpen}
        onClose={() => setReportState({ isOpen: false, targetId: '', targetType: 'post' })}
        targetId={reportState.targetId}
        targetType={reportState.targetType}
      />
      </div>
    </div>
  );
}
