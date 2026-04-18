import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Camera, ChevronDown, ChevronUp, Clock, Flag, Grid, Heart, Image as ImageIcon, MessageSquare, Reply, Save, Send, Settings, ThumbsDown, ThumbsUp, Trash2, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import type { Follow, Post, PostComment, ReadingHistory, Series } from '../types';
import { api } from '../lib/api';
import { NICK_EFFECT_OPTIONS, TEXT_EFFECT_OPTIONS } from '../lib/cosmetics';
import { resolveAssetUrl } from '../lib/r2Client';
import { uploadImage } from '../lib/uploadService';
import { useSession } from '../lib/useSession';
import { cn } from '../lib/utils';
import SeriesCard from '../components/SeriesCard';
import UserAvatar from '../components/UserAvatar';
import { formatDisplayRoles } from '../lib/roles';
import { renderTextWithCosmetics } from '../lib/textRenderer';
import ReportModal from '../components/ReportModal';
import TextEditorToolbar from '../components/TextEditorToolbar';
import EmojiStickerPicker from '../components/EmojiStickerPicker';
import { openUserCardWithEvent } from '../components/UserCardModal';
import { useConfirm } from '../components/ConfirmContext';

export default function Profile() {
  const { user, refresh, setUser } = useSession();
  const { confirm } = useConfirm();
  const location = useLocation();
  const navigate = useNavigate();
  const previewUserId = useMemo(() => new URLSearchParams(location.search).get('userId') || '', [location.search]);
  const isPreview = Boolean(previewUserId && previewUserId !== user?.uid);
  const [profileUser, setProfileUser] = useState<any>(null);
  const [mySeries, setMySeries] = useState<Series[]>([]);
  const [following, setFollowing] = useState<(Series & { userStatus?: string })[]>([]);
  const [history, setHistory] = useState<(Series & { lastReadChapterId: string; lastReadChapterTitle: string; updatedAt: string })[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, PostComment[]>>({});
  const [openPosts, setOpenPosts] = useState<string[]>([]);
  const [loadingComments, setLoadingComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyTargets, setReplyTargets] = useState<Record<string, { id: string; userId: string; userName: string } | null>>({});
  const [submittingCommentFor, setSubmittingCommentFor] = useState<string | null>(null);
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostImageUrl, setNewPostImageUrl] = useState<string | null>(null);
  const [newPostImagePreview, setNewPostImagePreview] = useState<string | null>(null);
  const [newPostEmoji, setNewPostEmoji] = useState<string | null>(null);
  const [newPostGifUrl, setNewPostGifUrl] = useState<string | null>(null);
  const [creatingPost, setCreatingPost] = useState(false);
  const [reportState, setReportState] = useState<{ isOpen: boolean; targetId: string; targetType: 'post' | 'post_comment' }>({
    isOpen: false,
    targetId: '',
    targetType: 'post',
  });
  const [siteSettings, setSiteSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'posts' | 'works' | 'following'>('posts');
  const [showSettings, setShowSettings] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editPhoto, setEditPhoto] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [bioExpanded, setBioExpanded] = useState(false);
  const postTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const postImageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.body.style.overflow = showSettings ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [showSettings]);

  useEffect(() => {
    const tab = new URLSearchParams(location.search).get('tab');
    if (!isPreview && tab === 'settings') {
      setShowSettings(true);
    }
  }, [isPreview, location.search]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      try {
        if (isPreview) {
          const [profileRes, seriesRes, postsRes, settingsRes] = await Promise.all([
            api.getPublicProfile(previewUserId),
            api.getSeries({ authorId: previewUserId }),
            api.getFeed('user', previewUserId),
            api.getSettings(),
          ]);
          const targetUser = profileRes.user || null;
          setProfileUser(targetUser as any);
          setMySeries(seriesRes.items);
          setPosts(postsRes.posts || []);
          setSiteSettings(settingsRes.settings);
          setCommentsByPost({});
          setOpenPosts([]);
          setFollowing([]);
          setHistory([]);
          setEditName(targetUser?.displayName || '');
          setEditBio(targetUser?.bio || '');
          setEditPhoto(targetUser?.photoURL || '');
          setActiveTab('posts');
          return;
        }

        const [seriesRes, followsRes, historyRes, postsRes, settingsRes] = await Promise.all([
          api.getSeries({ authorId: user.uid }), 
          api.getMyFollows(), 
          api.getMyHistory(),
          api.getFeed('user', user.uid),
          api.getSettings()
        ]);
        setProfileUser(user);
        setMySeries(seriesRes.items);
        setPosts(postsRes.posts || []);
        setCommentsByPost({});
        setOpenPosts([]);
        setSiteSettings(settingsRes.settings);
        setActiveTab('posts');

        const followSeries = await Promise.all(
          followsRes.items.map(async (follow: Follow) => {
            const detail = await api.getSeriesDetail(follow.seriesId);
            return { ...detail.series, userStatus: follow.status };
          }),
        );
        setFollowing(followSeries);

        const historySeries = await Promise.all(
          historyRes.items.map(async (item: ReadingHistory) => {
            const detail = await api.getSeriesDetail(item.seriesId);
            const chapter = detail.chapters.find((entry) => entry.id === item.chapterId);
            return {
              ...detail.series,
              lastReadChapterId: item.chapterId,
              lastReadChapterTitle: chapter?.title || `Bolum ${chapter?.number || item.chapterNumber}`,
              updatedAt: item.updatedAt,
            };
          }),
        );
        setHistory(historySeries);
        setEditName(user.displayName || '');
        setEditBio(user.bio || '');
        setEditPhoto(user.photoURL || '');
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [isPreview, previewUserId, user]);

  const handleSaveSettings = async () => {
    if (!user) return;
    try {
      const response = await api.updateMe({ displayName: editName, bio: editBio, photoURL: editPhoto });
      setUser(response.user);
      await refresh();
      setShowSettings(false);
      toast.success('Profil guncellendi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Profil guncellenemedi.');
    }
  };

  const handlePasswordChange = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('Sifre alanlarini doldur.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Yeni sifreler eslesmiyor.');
      return;
    }
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Sifre guncellendi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sifre guncellenemedi.');
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Lutfen gecerli bir resim sec.');
      return;
    }
    if (file.size > 1024 * 1024) {
      toast.error('Resim 1MB altinda olmali.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (loadEvent) => setEditPhoto((loadEvent.target?.result as string) || '');
    reader.readAsDataURL(file);
  };

  const syncPost = (nextPost: Post) => {
    setPosts((current) => current.map((item) => (item.id === nextPost.id ? nextPost : item)));
  };

  const handlePostImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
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

  const handleCreatePost = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || isPreview) {
      toast.error('Paylasim yapmak icin kendi profilinde olmalisin.');
      return;
    }
    const content = [newPostContent.trim(), newPostEmoji, newPostGifUrl].filter(Boolean).join(' ').trim();
    if (!content) {
      toast.error('Gonderi bos olamaz.');
      return;
    }
    setCreatingPost(true);
    try {
      await api.createPost(content, newPostImageUrl || undefined);
      const refreshedPosts = await api.getFeed('user', user.uid);
      setPosts(refreshedPosts.posts || []);
      setNewPostContent('');
      setNewPostEmoji(null);
      setNewPostGifUrl(null);
      clearPostImage();
      toast.success('Gonderi paylasildi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gonderi paylasilamadi.');
    } finally {
      setCreatingPost(false);
    }
  };

  const handleComposerAssetSelect = (value: string, type: 'emoji' | 'sticker' | 'gif') => {
    if (type === 'emoji') {
      setNewPostEmoji(value);
      return;
    }
    if (type === 'gif') {
      setNewPostGifUrl(value);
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
      <div key={comment.id} className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-4">
        <div className="flex gap-3">
          <button type="button" onClick={(event) => openUserCardWithEvent(comment.userId, event)} className="shrink-0">
            <UserAvatar src={comment.userPhoto} effectClass={comment.activeAvatarEffect} size="sm" className="h-8 w-8" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <button type="button" onClick={(event) => openUserCardWithEvent(comment.userId, event)} className={cn('text-[11px] font-black uppercase tracking-widest hover:underline', comment.activeNickEffect ? `nick-effect ${comment.activeNickEffect}` : 'text-white')}>
                {comment.userName}
              </button>
              <button
                type="button"
                onClick={() => navigate(`/feed?post=${encodeURIComponent(post.id)}&comment=${encodeURIComponent(comment.id)}`)}
                className="text-[10px] font-bold uppercase tracking-widest text-white/25 hover:text-white/65"
              >
                {new Date(comment.createdAt).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </button>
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
                onClick={() => setReplyTargets((current) => ({ ...current, [post.id]: { id: comment.id, userId: comment.userId, userName: comment.userName } }))}
                className="flex items-center gap-1.5 transition-colors hover:text-cyan-300"
              >
                <Reply size={13} /> Yanitla
              </button>
              <button type="button" onClick={() => setReportState({ isOpen: true, targetId: comment.id, targetType: 'post_comment' })} className="flex items-center gap-1.5 transition-colors hover:text-orange-300">
                <Flag size={13} /> Bildir
              </button>
              {(user?.uid === comment.userId || user?.roles.includes('admin')) && (
                <button type="button" onClick={() => void handleDeleteComment(post.id, comment.id)} className="flex items-center gap-1.5 transition-colors hover:text-red-300">
                  <Trash2 size={13} /> Sil
                </button>
              )}
            </div>
            {replies.length > 0 && <div className="mt-4 space-y-3 border-l border-white/10 pl-4">{replies.map((reply) => renderCommentThread(post, reply))}</div>}
          </div>
        </div>
      </div>
    );
  };

  if (!user) return <div className="py-20 text-center text-2xl font-black uppercase italic tracking-tighter">Lutfen once giris yapin</div>;
  if (!profileUser) return null;
  const novelWorks = mySeries.filter((series) => series.type === 'novel');
  const showWorksTab = novelWorks.length > 0;
  const bioText = profileUser.bio || 'Henuz bir biyografi eklenmemis.';
  const bioParagraphs = bioText
    .split(/\n\s*\n/)
    .map((paragraph: string) => paragraph.trim())
    .filter(Boolean);
  const hasBioContent = Boolean(profileUser.bio?.trim());
  const allowedNickEffects = new Set(NICK_EFFECT_OPTIONS.map((item) => item.key));
  const allowedTextEffects = new Set(TEXT_EFFECT_OPTIONS.map((item) => item.key));
  const activeProfileCoverUrl = resolveAssetUrl(profileUser.activeProfileCover);
  const safeNickEffect = allowedNickEffects.has(profileUser.activeNickEffect) ? profileUser.activeNickEffect : '';
  const safeTextEffect = allowedTextEffects.has(profileUser.activeTextEffect) ? profileUser.activeTextEffect : '';

  const STATUS_MAP = {
    reading: { label: 'OKUYORUM', color: 'bg-green-600' },
    completed: { label: 'BITIRDIM', color: 'bg-blue-600' },
    'on-hold': { label: 'BEKLEMEDE', color: 'bg-yellow-600' },
    dropped: { label: 'BIRAKTIM', color: 'bg-red-600' },
    'plan-to-read': { label: 'PLANLIYORUM', color: 'bg-zinc-600' },
  } as const;

  const badgeCatalog = siteSettings?.storeConfig?.catalogItems?.filter((item) => item.type === 'badge') || [];
  const userBadges = (profileUser.earnedBadges || []).map((badgeId: string) => badgeCatalog.find((b) => b.id === badgeId)).filter(Boolean);
  const totalChapterCount = mySeries.reduce((sum, series) => sum + Number(series.chapterCount || 0), 0);
  const entries = Object.entries(commentsByPost) as Array<[string, PostComment[]]>;
  const visibleRootsByPost = Object.fromEntries(entries.map(([postId, items]) => [postId, items.filter((item) => !item.parentId)])) as Record<string, PostComment[]>;
  const sortedHistory = [...history].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const recentSeries = sortedHistory.filter((item, index, arr) => arr.findIndex((entry) => entry.id === item.id) === index).slice(0, 3);
  const recentChapters = sortedHistory.slice(0, 2);

  return (
    <div className="space-y-12">
      <section className="space-y-0">
        <div
          className="relative min-h-[310px] overflow-visible rounded-[2.35rem] border border-[#5b8390]/55 bg-[#5f4638] px-5 pb-14 pt-7 shadow-[0_24px_80px_rgba(0,0,0,0.42)] sm:min-h-[338px] sm:px-7 sm:pb-16 sm:pt-8 lg:px-8"
          style={activeProfileCoverUrl ? { backgroundImage: `linear-gradient(rgba(7,10,13,0.36),rgba(7,10,13,0.58)), url(${activeProfileCoverUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
        >
          <div className="absolute inset-0 rounded-[2.35rem] bg-[linear-gradient(180deg,rgba(0,0,0,0.06)_0%,rgba(0,0,0,0.3)_100%)]" />
          {!isPreview && (
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="absolute right-5 top-6 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white/90 shadow-lg backdrop-blur-md transition-all hover:bg-white/20"
            >
              <Settings size={20} />
            </button>
          )}

          <div className="absolute left-0 top-0 z-20 -translate-y-1/2 rounded-[1.35rem] border border-[#5f8690]/65 bg-[#405e66]/92 px-5 py-2.5 shadow-xl sm:left-0">
            <h1 className="min-w-0 text-[2.05rem] font-black uppercase tracking-[-0.06em] italic leading-none text-[#fff2d8] sm:text-[2.55rem]">
              <span className={cn(safeNickEffect ? `nick-effect ${safeNickEffect}` : '')}>{profileUser.displayName}</span>
            </h1>
          </div>

          <div className="absolute bottom-0 left-[-0.75rem] z-20 h-[8.4rem] w-[8.4rem] translate-y-[26%] sm:left-[-0.6rem] sm:h-[9.35rem] sm:w-[9.35rem] sm:translate-y-[28%]">
            <UserAvatar src={profileUser.photoURL || undefined} alt={profileUser.displayName} size="lg" effectClass={profileUser.activeAvatarEffect} className="h-full w-full" />
          </div>

        </div>

        <div className="space-y-6 pt-6">
          <div className="flex flex-wrap items-center gap-2 rounded-[1.85rem] border border-white/10 bg-white/[0.03] p-4 backdrop-blur-sm ml-[8.4rem] sm:ml-[9.35rem]">
            {formatDisplayRoles(profileUser.roles).map((role: string) => (
              <span key={role} className={cn('shrink-0 rounded-full border px-5 py-2 text-[10px] font-black uppercase tracking-[0.18em] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]', role === 'admin' ? 'border-orange-300/60 bg-[#ff5a00] text-white' : 'border-[#6c8f99]/65 bg-[#425d66]/88 text-[#ffe6bf]')}>
                {role}
              </span>
            ))}
          </div>

          <div className="flex min-h-[3.1rem] flex-wrap items-center gap-x-5 gap-y-2 rounded-[1.6rem] border border-[#8a5f3f]/70 bg-[#56371f]/88 px-5 py-3 text-[11px] font-black uppercase tracking-[0.22em] text-[#ffd792] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="flex items-center gap-2"><Grid size={15} className="text-[#f5b45a]" />{mySeries.length} seri</div>
            <div className="flex items-center gap-2"><BookOpen size={15} className="text-[#f5b45a]" />{totalChapterCount} bolum</div>
            <div className="flex items-center gap-2"><Heart size={15} className="text-[#f5b45a]" />{isPreview ? Number(profileUser.followingCount || 0) : following.length} takip</div>
            <div className="flex items-center gap-2"><Clock size={15} className="text-[#f5b45a]" />{posts.length} gonderi</div>
          </div>

          {hasBioContent ? (
            <div className="relative w-full rounded-[1.85rem] border border-white/8 bg-[#080808]/88 px-7 py-7 pr-20 shadow-[0_18px_40px_rgba(0,0,0,0.28)]" style={{ minHeight: '3.1rem' }}>
              <div
                className="space-y-3 overflow-hidden"
                style={
                  bioExpanded
                    ? undefined
                    : {
                        display: '-webkit-box',
                        WebkitBoxOrient: 'vertical',
                        WebkitLineClamp: 2,
                      }
                }
              >
                {bioParagraphs.map((paragraph, index) => (
                  <p
                    key={`${index}-${paragraph.slice(0, 24)}`}
                    className={cn(
                      'text-[1.05rem] font-medium italic leading-[1.9] text-white/78',
                      safeTextEffect,
                    )}
                  >
                    {renderTextWithCosmetics(paragraph)}
                  </p>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setBioExpanded((current) => !current)}
                className="absolute right-0 top-0 flex h-[2.9rem] w-[2.9rem] items-center justify-center rounded-bl-[1rem] rounded-tr-[1.85rem] border-b border-l border-[#5f7680]/45 bg-[#34464d]/48 text-[#d7e3e7] transition-all hover:bg-[#40565f]/68"
                aria-label={bioExpanded ? 'Biyografiyi kapat' : 'Biyografiyi ac'}
                title={bioExpanded ? 'Biyografiyi kapat' : 'Biyografiyi ac'}
              >
                {bioExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            </div>
          ) : null}

          {userBadges.length > 0 && (
            <div className="flex max-w-[280px] flex-wrap justify-center gap-3 lg:justify-start">
              {userBadges.map((badge, idx) => (
                <div key={badge.id || idx} className="group flex flex-col items-center gap-1">
                  <div className="h-10 w-10 overflow-hidden rounded-lg border border-white/10 bg-black/40 p-1 backdrop-blur-sm transition-transform group-hover:scale-110">
                    <img src={badge.assetUrl} alt={badge.title} className="h-full w-full object-contain" />
                  </div>
                  <span className="text-[8px] font-black uppercase tracking-widest text-white/50 transition-colors group-hover:text-white">{badge.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <AnimatePresence>
        {!isPreview && showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/80 p-3 backdrop-blur-sm sm:p-6">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="relative flex h-[75vh] w-[75vw] max-h-[75vh] max-w-[75vw] min-w-[min(92vw,40rem)] flex-col overflow-hidden rounded-[3rem] border border-white/10 bg-zinc-900 p-6 sm:p-10">
              <button type="button" onClick={() => setShowSettings(false)} className="absolute right-8 top-8 text-white/40 transition-colors hover:text-white">
                <X size={24} />
              </button>
              <div className="space-y-2">
                <h2 className="text-3xl font-black uppercase tracking-tighter italic">Profil Ayarlari</h2>
                <p className="text-xs font-bold uppercase tracking-widest text-white/40">Kisisel bilgilerini guncelle</p>
              </div>
              <div className="space-y-6 overflow-y-auto pr-1">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Profil Resmi</label>
                  <div className="flex items-center gap-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-white/10">
                      <img src={editPhoto || profileUser.photoURL || undefined} className="h-full w-full object-cover" />
                    </div>
                    <div className="flex-1 space-y-2">
                      <input type="text" value={editPhoto} onChange={(event) => setEditPhoto(event.target.value)} placeholder="https://..." className="w-full rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" />
                      <div className="flex items-center gap-2">
                        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-black uppercase italic tracking-widest transition-colors hover:bg-white/10">
                          <Camera size={14} />
                          Dosya Sec
                          <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                        </label>
                        <span className="text-[8px] font-bold uppercase tracking-widest text-white/20">MAX 1MB</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Kullanici Adi</label>
                  <input type="text" value={editName} onChange={(event) => setEditName(event.target.value)} className="w-full rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Biyografi</label>
                  <textarea value={editBio} onChange={(event) => setEditBio(event.target.value)} rows={4} className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" />
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">E-posta</p>
                  <p className="mt-1 text-sm font-mono text-white/60">{profileUser.email}</p>
                </div>

                <div className="space-y-3 rounded-[2rem] border border-white/10 bg-white/5 p-4">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Sifre Degistir</div>
                  <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="Mevcut sifre" className="w-full rounded-2xl border border-white/10 bg-black/20 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" />
                  <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Yeni sifre" className="w-full rounded-2xl border border-white/10 bg-black/20 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" />
                  <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Yeni sifre tekrar" className="w-full rounded-2xl border border-white/10 bg-black/20 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" />
                  <button type="button" onClick={handlePasswordChange} className="w-full rounded-2xl border border-white/10 bg-white/10 py-4 text-[10px] font-black uppercase tracking-widest text-white">
                    Sifreyi Degistir
                  </button>
                </div>

                <button type="button" onClick={handleSaveSettings} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-orange-600 py-6 font-black uppercase tracking-widest text-white transition-all hover:bg-orange-700">
                  <Save size={20} />
                  Degisiklikleri Kaydet
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <section className="space-y-8">
        <div className="flex items-center justify-between border-b border-white/8 pb-4">
          <div className="flex flex-wrap gap-x-8 gap-y-3 sm:gap-x-10">
            <button type="button" onClick={() => setActiveTab('posts')} className={cn('text-[2rem] font-black uppercase tracking-[-0.07em] italic leading-none transition-all', activeTab === 'posts' ? 'text-[#ff5a00]' : 'text-white/30 hover:text-white/70')}>Gönderiler</button>
            {showWorksTab && <button type="button" onClick={() => setActiveTab('works')} className={cn('text-[2rem] font-black uppercase tracking-[-0.07em] italic leading-none transition-all', activeTab === 'works' ? 'text-[#ff5a00]' : 'text-white/30 hover:text-white/70')}>Eserler</button>}
            {!isPreview && <button type="button" onClick={() => setActiveTab('following')} className={cn('text-[2rem] font-black uppercase tracking-[-0.07em] italic leading-none transition-all', activeTab === 'following' ? 'text-[#ff5a00]' : 'text-white/30 hover:text-white/70')}>Takip Edilenler</button>}
          </div>
        </div>

        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-600 border-t-transparent" />
          </div>
        ) : (
          <>
            {activeTab === 'posts' && (
              <div className="space-y-6 max-w-3xl">
                {!isPreview && (
                  <form onSubmit={handleCreatePost} className="rounded-[2rem] border border-white/8 bg-white/[0.03] p-5 shadow-[0_22px_50px_rgba(0,0,0,0.22)]">
                    <div className="flex gap-4">
                      <button type="button" onClick={(event) => openUserCardWithEvent(user.uid, event)} className="shrink-0 pt-1">
                        <UserAvatar src={user.photoURL} effectClass={user.activeAvatarEffect} size="md" />
                      </button>
                      <div className="flex-1 space-y-4">
                        <div className="overflow-hidden rounded-[1.4rem] border border-white/5 bg-black/50">
                          <TextEditorToolbar textareaRef={postTextareaRef} value={newPostContent} onChange={setNewPostContent} />
                          <textarea
                            ref={postTextareaRef}
                            value={newPostContent}
                            onChange={(event) => setNewPostContent(event.target.value)}
                            placeholder="Ne dusunuyorsun?"
                            className="w-full min-h-[112px] resize-none border-none bg-transparent px-4 py-3 text-sm outline-none"
                          />
                        </div>
                        {(newPostEmoji || newPostGifUrl || newPostImagePreview) && (
                          <div className="flex flex-wrap items-start gap-3">
                            {newPostEmoji ? (
                              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/35 px-4 py-3">
                                <span className="text-2xl leading-none">{newPostEmoji}</span>
                                <button type="button" onClick={() => setNewPostEmoji(null)} className="text-white/50 transition-colors hover:text-white">
                                  <X size={14} />
                                </button>
                              </div>
                            ) : null}
                            {newPostGifUrl ? (
                              <div className="relative overflow-hidden rounded-[1.4rem] border border-white/10 bg-black/40">
                                <img src={newPostGifUrl} alt="Secili gif" className="h-24 w-24 object-contain" />
                                <button type="button" onClick={() => setNewPostGifUrl(null)} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white">
                                  <X size={14} />
                                </button>
                              </div>
                            ) : null}
                          </div>
                        )}
                        {newPostImagePreview && (
                          <div className="relative overflow-hidden rounded-[1.4rem] border border-white/10 bg-black/40">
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
                          <button type="submit" disabled={creatingPost || ![newPostContent.trim(), newPostEmoji, newPostGifUrl].some(Boolean)} className="flex items-center gap-2 rounded-full bg-orange-600 px-6 py-2 text-xs font-black uppercase tracking-widest text-white disabled:opacity-50">
                            <Send size={14} /> {creatingPost ? 'Paylasiliyor...' : 'Paylas'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                )}
                {posts.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-white/10 bg-white/5 py-20 text-center text-white/40">Burada henüz bir gönderi yok.</div>
                ) : (
                  posts.map((post) => {
                    const commentsOpen = openPosts.includes(post.id);
                    const rootComments = visibleRootsByPost[post.id] || [];
                    const replyTarget = replyTargets[post.id];
                    return (
                      <div key={post.id} className="rounded-3xl border border-white/10 bg-white/5 p-5 transition-colors hover:bg-white/[0.07]">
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
                              <button
                                type="button"
                                onClick={() => navigate(`/feed?post=${encodeURIComponent(post.id)}`)}
                                className="text-[10px] font-bold uppercase tracking-widest text-white/30 hover:text-white/70"
                              >
                                {new Date(post.createdAt).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              </button>
                            </div>
                            <button type="button" onClick={() => navigate(`/feed?post=${encodeURIComponent(post.id)}`)} className={cn('text-left whitespace-pre-wrap break-words text-sm leading-relaxed hover:text-white', post.activeTextEffect || 'text-white/80')}>
                              {renderTextWithCosmetics(post.content)}
                            </button>
                            {post.attachmentUrl && (
                              <button type="button" onClick={() => navigate(`/feed?post=${encodeURIComponent(post.id)}`)} className="mt-4 block w-full overflow-hidden rounded-2xl border border-white/10 bg-black/50">
                                <img src={post.attachmentUrl} alt="Gonderi" className="w-full max-h-[400px] object-cover" loading="lazy" />
                              </button>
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
                                    textareaRef={{ current: null } as any}
                                    value={commentDrafts[post.id] || ''}
                                    onChange={(value) => setCommentDrafts((current) => ({ ...current, [post.id]: value }))}
                                  />
                                  <textarea
                                    value={commentDrafts[post.id] || ''}
                                    onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))}
                                    placeholder="Yorumunu yaz..."
                                    className="w-full min-h-[84px] resize-none border-none bg-transparent px-4 py-3 text-sm outline-none"
                                  />
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <EmojiStickerPicker onSelect={(value, type) => setCommentDrafts((current) => ({ ...current, [post.id]: `${current[post.id] || ''}${type === 'emoji' ? value : ` ${value}`}` }))} />
                                  <button type="button" onClick={() => void handleSubmitComment(post.id)} disabled={submittingCommentFor === post.id} className="flex items-center gap-2 rounded-full bg-orange-600 px-5 py-2 text-[11px] font-black uppercase tracking-widest text-white disabled:opacity-50">
                                    <Send size={14} /> {submittingCommentFor === post.id ? 'Gonderiliyor...' : 'Yorum Yap'}
                                  </button>
                                </div>

                                {loadingComments[post.id] ? (
                                  <div className="py-6 text-center text-sm text-white/35">Yorumlar yukleniyor...</div>
                                ) : rootComments.length === 0 ? (
                                  <div className="py-6 text-center text-sm text-white/35">Henuz yorum yok. Ilk yorumu sen yaz.</div>
                                ) : (
                                  <div className="space-y-3">{rootComments.map((comment) => renderCommentThread(post, comment))}</div>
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
            )}

            {activeTab !== 'posts' && (
              <div className="catalog-grid">
                {activeTab === 'works' && (
                  novelWorks.length > 0 ? novelWorks.map((series, index) => (
                    <motion.div key={series.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }} className="space-y-3">
                      <SeriesCard series={series} />
                    </motion.div>
                  )) : <div className="col-span-full rounded-3xl border border-dashed border-white/10 bg-white/5 py-20 text-center"><p className="font-bold uppercase tracking-widest text-white/30">Novel eser yok.</p></div>
                )}

                {activeTab === 'following' && (
                  following.length > 0 ? following.map((series, index) => (
                    <motion.div key={series.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }} className="group relative">
                      <SeriesCard series={series} />
                      {series.userStatus && (
                        <div className={cn('absolute right-2 top-2 rounded-md px-2 py-1 text-[8px] font-black uppercase tracking-widest text-white shadow-lg', STATUS_MAP[series.userStatus as keyof typeof STATUS_MAP]?.color || 'bg-zinc-600')}>
                          {STATUS_MAP[series.userStatus as keyof typeof STATUS_MAP]?.label}
                        </div>
                      )}
                    </motion.div>
                  )) : <div className="col-span-full rounded-3xl border border-dashed border-white/10 bg-white/5 py-20 text-center"><p className="font-bold uppercase tracking-widest text-white/30">Henuz bir seriyi takip etmiyorsun.</p></div>
                )}

                {activeTab === 'history' && (
                  history.length > 0 ? (
                    <div className="col-span-full grid gap-5 lg:grid-cols-[1.1fr_1fr]">
                      <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6">
                        <div className="mb-5 flex items-center justify-between">
                          <div>
                            <div className="text-[11px] font-black uppercase tracking-[0.24em] text-orange-300">Son 3 Seri</div>
                            <div className="mt-1 text-sm text-white/45">Okunma kosulu saglanan en son seriler</div>
                          </div>
                          <BookOpen size={18} className="text-[#f5b45a]" />
                        </div>
                        <div className="space-y-3">
                          {recentSeries.map((series) => (
                            <button key={`recent-series-${series.id}`} type="button" onClick={() => navigate(`/series/${series.id}`)} className="flex w-full items-center justify-between rounded-[1.35rem] border border-white/10 bg-black/25 px-4 py-3 text-left transition-colors hover:border-orange-400/40 hover:bg-black/35">
                              <div className="min-w-0">
                                <div className="truncate text-sm font-black uppercase tracking-wide text-white/88">{series.title}</div>
                                <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.18em] text-white/38">Seri Detayina Git</div>
                              </div>
                              <div className="ml-3 shrink-0 text-right">
                                <div className="text-[11px] font-black uppercase tracking-[0.18em] text-[#f5b45a]">{new Date(series.updatedAt).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}</div>
                                <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/38">{new Date(series.updatedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6">
                        <div className="mb-5 flex items-center justify-between">
                          <div>
                            <div className="text-[11px] font-black uppercase tracking-[0.24em] text-orange-300">Son 2 Bolum</div>
                            <div className="mt-1 text-sm text-white/45">Tiklayip okumaya devam edebilirsin</div>
                          </div>
                          <Clock size={18} className="text-[#f5b45a]" />
                        </div>
                        <div className="space-y-3">
                          {recentChapters.map((series, index) => (
                            <button key={`recent-chapter-${series.id}-${index}`} type="button" onClick={() => navigate(`/read/${series.id}/${series.lastReadChapterId}`)} className="flex w-full flex-col rounded-[1.35rem] border border-white/10 bg-black/25 px-4 py-3 text-left transition-colors hover:border-orange-400/40 hover:bg-black/35">
                              <span className="text-[11px] font-black uppercase tracking-[0.18em] text-white/42">{series.title}</span>
                              <span className="mt-2 line-clamp-1 text-sm font-bold text-white/88">{series.lastReadChapterTitle}</span>
                              <span className="mt-3 text-[11px] font-black uppercase tracking-[0.18em] text-[#f5b45a]">
                                {new Date(series.updatedAt).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' })} {new Date(series.updatedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : <div className="col-span-full rounded-3xl border border-dashed border-white/10 bg-white/5 py-20 text-center"><p className="font-bold uppercase tracking-widest text-white/30">Okuma gecmisin bos.</p></div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <ReportModal
        isOpen={reportState.isOpen}
        onClose={() => setReportState({ isOpen: false, targetId: '', targetType: 'post' })}
        targetId={reportState.targetId}
        targetType={reportState.targetType}
      />
    </div>
  );
}
