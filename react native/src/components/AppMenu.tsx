// src/components/AppMenu.tsx
//
// Wires MenuDrawer + AddMemoryModal + AboutModal + the export/import/reset
// handlers together in one place, so every screen that needs a hamburger
// menu (Landing, Constellation, MemoryView) just renders
// `<AppMenu visible={...} onClose={...} onBackToLanding={...} />` instead
// of each duplicating this logic. No equivalent file exists in either
// other platform — Flutter's app_shell.dart and web's App.tsx each own
// this logic once already, at their single shared app-shell root; RN's
// per-screen stack navigation doesn't have one equivalent root to put it
// in, so this component exists to avoid triplicating it instead.

import React, { useState } from 'react';
import * as Sharing from 'expo-sharing';
import { useTranslation } from 'react-i18next';

import { useMemoriesStore } from '../state/memoriesStore';
import { useToastStore } from '../state/toastStore';
import { MenuDrawer } from './MenuDrawer';
import { AddMemoryModal } from './AddMemoryModal';
import { AboutModal } from './AboutModal';

interface AppMenuProps {
  visible: boolean;
  onClose: () => void;
  onBackToLanding: () => void;
}

export function AppMenu({ visible, onClose, onBackToLanding }: AppMenuProps) {
  const { t } = useTranslation();
  const hasMemories = useMemoriesStore((s) => s.hasMemories);
  const exportArchiveAsZip = useMemoriesStore((s) => s.exportArchiveAsZip);
  const importArchiveFromZip = useMemoriesStore((s) => s.importArchiveFromZip);
  const resetArchive = useMemoriesStore((s) => s.resetArchive);
  const showToast = useToastStore((s) => s.show);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const handleExport = async () => {
    try {
      const zipPath = await exportArchiveAsZip();
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) await Sharing.shareAsync(zipPath);
      showToast(t('app.toasts.archiveExported'));
    } catch (e) {
      showToast(t('app.toasts.exportFailed', { error: String(e) }), 'err');
    }
  };

  const handleImport = async (fileUri: string) => {
    try {
      await importArchiveFromZip(fileUri);
      showToast(t('app.toasts.archiveImported'));
    } catch (e) {
      showToast(t('app.toasts.importFailed', { error: String(e) }), 'err');
    }
  };

  const handleReset = async () => {
    await resetArchive();
  };

  return (
    <>
      <MenuDrawer
        visible={visible}
        onClose={onClose}
        hasMemories={hasMemories}
        onAddMemory={() => setShowAddModal(true)}
        onExport={handleExport}
        onImport={handleImport}
        onReset={handleReset}
        onBackToLanding={onBackToLanding}
        onAbout={() => setShowAbout(true)}
      />
      {showAddModal && <AddMemoryModal onClose={() => setShowAddModal(false)} />}
      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
    </>
  );
}
