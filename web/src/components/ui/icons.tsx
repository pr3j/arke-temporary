// Central icon export file - import only what we need.
//
// Everywhere else in the app (App.tsx's Header/MenuDrawer, MemoryConstellation,
// MemoryView, AddMemoryModal) uses plain text/emoji glyphs instead of
// FontAwesome. Only TheGift.tsx and BlackHoleLanding.tsx use this <Icon />
// component, and between them they only ever render three icons — so that's
// all we register. Add more here (import + library.add + Icons map) if a
// future screen needs one.
import { library } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faDownload, faImage, faStar } from '@fortawesome/free-solid-svg-icons';

library.add(faDownload, faImage, faStar);

export { FontAwesomeIcon as Icon };

export const Icons = {
  DOWNLOAD: 'download',
  IMAGE: 'image',
  STAR: 'star',
} as const;

export type IconName = typeof Icons[keyof typeof Icons];
