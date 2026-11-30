import { useState } from 'react';

interface CreateMoodFormProps {
  initial?: { label: string; emoji: string; color: string };
  onSave: (data: { label: string; emoji: string; color: string }) => void;
  onCancel: () => void;
}

export function CreateMoodForm({ initial, onSave, onCancel }: CreateMoodFormProps) {
  const [label, setLabel] = useState(initial?.label || '');
  const [emoji, setEmoji] = useState(initial?.emoji || '😌');
  const [color, setColor] = useState(initial?.color || '#6bc577');

  const handleSave = () => {
    if (!label.trim()) return;
    onSave({ label: label.trim(), emoji: emoji.trim() || '😌', color });
  };

  return (
    <div className="flex flex-col gap-2 p-3 bg-white/5 rounded-xl border border-white/10">
      <div className="flex items-center gap-2">
        <input
          value={emoji}
          onChange={e => setEmoji(e.target.value)}
          className="w-10 h-10 text-center bg-white/5 border border-white/10 rounded-lg text-white text-lg"
          maxLength={4}
        />
        <input
          value={label}
          onChange={e => setLabel(e.target.value)}
          placeholder="Mood name"
          className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white/80 text-sm font-mono focus:outline-none focus:border-white/25 placeholder:text-white/20"
        />
        <input
          type="color"
          value={color}
          onChange={e => setColor(e.target.value)}
          className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-none"
        />
      </div>
      <div className="flex gap-2 justify-end">
        <button onClick={onCancel}
          className="px-3 py-1 text-[10px] font-mono text-white/40 hover:text-white/60 transition"
        >Cancel</button>
        <button onClick={handleSave}
          className="px-3 py-1 text-[10px] font-mono text-white bg-white/10 hover:bg-white/15 rounded-lg transition"
        >Save</button>
      </div>
    </div>
  );
}
