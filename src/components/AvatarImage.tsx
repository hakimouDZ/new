import { useState } from 'react';

interface AvatarImageProps {
  src?: string;
  name: string;
  className?: string;
}

export function AvatarImage({ src, name, className = 'w-10 h-10' }: AvatarImageProps) {
  const [failed, setFailed] = useState(false);
  const initial = (name || 'C').trim().charAt(0).toUpperCase();

  if (!src || failed) {
    return (
      <div
        aria-label={name}
        className={`${className} rounded-full bg-teal-50 border border-teal-200 text-teal-800 font-display font-semibold flex items-center justify-center shrink-0 select-none`}
      >
        {initial}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded-full object-cover border border-slate-200 shrink-0`}
    />
  );
}
