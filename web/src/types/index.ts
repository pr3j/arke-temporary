// src/types/index.ts
export type Mood = string;

export interface MoodDefinition {
  value: Mood;
  label: string;
  color: string;
  emoji: string;
  isCustom?: boolean;
}

export const DEFAULT_MOODS: MoodDefinition[] = [
  { value: 'melancholy',       label: 'Melancholy',       color: '#4a6fa5', emoji: '🌧', isCustom: false },
  { value: 'quiet-joy',        label: 'Quiet Joy',        color: '#6bc577', emoji: '🌿', isCustom: false },
  { value: 'golden-hour',      label: 'Golden Hour',      color: '#d4a53c', emoji: '🌅', isCustom: false },
  { value: 'lonely-machine',   label: 'Lonely Machine',   color: '#9999bb', emoji: '🤖', isCustom: false },
  { value: 'forgotten-detail', label: 'Forgotten Detail', color: '#c57bb5', emoji: '🔮', isCustom: false },
];

export interface LinkPreview {
  url: string;
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
  type: 'youtube' | 'vimeo' | 'image' | 'video' | 'link';
  embedId?: string;
}

export interface Reply {
  id: string;
  content: string;
  timestamp: Date;
  layer: number;
  parentReplyId?: string;
  images?: string[];
  links?: LinkPreview[];
}

export interface Location {
  name: string;
  lat: number;
  lng: number;
}

export interface Memory {
  id: string;
  photoUrl: string;
  thumbnailUrl: string;
  story: string;
  mood: Mood;
  location?: Location;
  replies: Reply[];
  dateAdded: Date;
  timesViewed: number;
  lastViewed?: Date;
}

export interface Archive {
  version: string;
  memories: Memory[];
  createdAt: Date;
  updatedAt: Date;
}
