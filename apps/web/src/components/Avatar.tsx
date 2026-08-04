'use client';

export function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${h} 62% 52%)`;
}

export function initials(name: string): string {
  const trimmed = (name || '?').trim();
  if (!trimmed) return '?';
  // 中文取首字，英文取首字母（最多 2）
  const isCJK = /[一-龥]/.test(trimmed[0]);
  if (isCJK) return trimmed.slice(0, 1);
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return trimmed.slice(0, 2).toUpperCase();
}

export default function Avatar({
  name,
  size = 32,
  color,
}: {
  name: string;
  size?: number;
  color?: string;
}) {
  const bg = color || avatarColor(name);
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        background: bg,
        fontSize: Math.round(size * 0.42),
      }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
