'use client';

const EMOJIS = [
  '📄', '📝', '📌', '📚', '📁', '🗂️', '🗒️', '📋',
  '💡', '🔥', '⭐', '✅', '🚀', '🎯', '⚡', '🌟',
  '🧠', '🧩', '🛠️', '🔧', '🔒', '📊', '📈', '🎨',
  '❤️', '👍', '🔔', '🌈', '🍀', '🌐', '🤝', '📞',
  '🏠', '🧭', '💬', '🧪', '💼', '🏷️', '🔍', '📅',
];

export default function EmojiPicker({
  onPick,
  onRemove,
}: {
  onPick: (e: string) => void;
  onRemove: () => void;
}) {
  return (
    <div className="emoji-pop">
      <div className="emoji-grid">
        {EMOJIS.map((e) => (
          <button
            key={e}
            type="button"
            className="emoji-cell"
            onClick={() => onPick(e)}
          >
            {e}
          </button>
        ))}
      </div>
      <button type="button" className="emoji-remove" onClick={onRemove}>
        移除图标
      </button>
    </div>
  );
}
