import { User } from 'lucide-react';
import { cn } from '../lib/utils';

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

const sizeMap: Record<AvatarSize, string> = {
  sm: 'h-[2.625rem] w-[2.625rem]',
  md: 'h-[3.125rem] w-[3.125rem]',
  lg: 'h-16 w-16',
  xl: 'h-24 w-24 sm:h-28 sm:w-28',
};

export default function UserAvatar({
  src,
  alt,
  size = 'md',
  effectClass,
  className,
}: {
  src?: string | null;
  alt?: string;
  size?: AvatarSize;
  effectClass?: string | null;
  className?: string;
}) {
  return (
    <div className={cn('avatar-frame shrink-0', sizeMap[size], className)}>
      <div className={cn('avatar-shell relative h-full w-full rounded-full', effectClass || 'effect-none')}>
        <div className="avatar-img relative z-[2] h-full w-full overflow-hidden rounded-full border border-white/10 bg-white/5">
          {src ? (
            <img src={src} alt={alt || 'Profil'} className="h-full w-full rounded-full object-cover object-center" referrerPolicy="no-referrer" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-white/55">
              <User size={size === 'xl' ? 40 : size === 'lg' ? 26 : 18} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
