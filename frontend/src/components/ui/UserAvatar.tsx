'use client';

import React, { useState } from 'react';

interface UserAvatarProps {
  /** The URL to the user's profile image (e.g. from Google OAuth) */
  src?: string | null;
  /** Full name or email used to derive initials for the fallback */
  name?: string | null;
  /** Tailwind size classes applied to the wrapping element */
  className?: string;
  alt?: string;
}

/** Derives up to 2 initials from a name or email string */
function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name
    .replace(/@.*$/, '') // strip email domain
    .replace(/[._\-+]/g, ' ') // treat separators as spaces
    .split(' ')
    .filter(Boolean);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Derives a stable HSL background colour from a string */
function getAvatarColor(name?: string | null): string {
  const str = name || '?';
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 55%, 48%)`;
}

/**
 * Renders a user avatar:
 *  - If `src` is provided and loads successfully → shows the image.
 *  - Otherwise → shows a coloured circle with the user's initials.
 */
export function UserAvatar({ src, name, className = 'w-9 h-9', alt }: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const showFallback = !src || imgFailed;
  const initials = getInitials(name);
  const bgColor = getAvatarColor(name);

  if (showFallback) {
    return (
      <span
        className={`${className} rounded-full flex items-center justify-center shrink-0 select-none font-semibold text-white text-xs border border-white/20`}
        style={{ backgroundColor: bgColor }}
        aria-label={alt || name || 'User avatar'}
      >
        {initials}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt || name || 'User avatar'}
      className={`${className} rounded-full object-cover border border-gray-200 shrink-0`}
      onError={() => setImgFailed(true)}
    />
  );
}
