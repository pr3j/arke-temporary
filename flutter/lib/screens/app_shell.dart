// lib/screens/app_shell.dart
//
// Mirrors App.tsx's top-level Stage state machine (landing / constellation
// / memory) plus its modal layer (add-memory, menu drawer, about) and toast
// wiring. landing_screen.dart, constellation_screen.dart,
// memory_view_screen.dart, and add_memory_modal.dart are all placeholders
// as of this writing (see each file's header) — this orchestrator is
// written against their real, final interfaces regardless, so swapping a
// placeholder for its full implementation later shouldn't require changing
// anything here.

import 'dart:io';
import 'dart:ui' as ui;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';

import '../models/memory.dart';
import '../providers/memories_provider.dart';
import '../widgets/menu_drawer.dart';
import '../widgets/toast.dart';
import 'about_modal.dart';
import 'add_memory_modal.dart';
import 'constellation_screen.dart';
import 'gift_screen.dart';
import 'landing_screen.dart';
import 'memory_view_screen.dart';

enum _Stage { landing, constellation, memory }

class AppShell extends ConsumerStatefulWidget {
  const AppShell({super.key});

  @override
  ConsumerState<AppShell> createState() => _AppShellState();
}

class _AppShellState extends ConsumerState<AppShell> {
  _Stage _stage = _Stage.landing;
  // A memory *id* rather than a Memory snapshot — MemoryViewScreen reads
  // the live memory from memoriesProvider by this id, so edits/replies
  // made inside it are reflected immediately with no separate "keep
  // currentMemory in sync" step needed (unlike App.tsx's dedicated
  // useEffect for this).
  String? _currentMemoryId;
  bool _showAddModal = false;
  bool _showMenu = false;
  bool _showAbout = false;
  Memory? _giftMemory;

  void _selectMemory(Memory memory) {
    setState(() {
      _currentMemoryId = memory.id;
      _stage = _Stage.memory;
    });
    ref.read(memoriesProvider.notifier).incrementViews(memory.id);
  }

  void _backToConstellation() {
    setState(() {
      _stage = _Stage.constellation;
      _currentMemoryId = null;
    });
  }

  Future<void> _handleExport() async {
    try {
      final file = await ref.read(memoriesProvider.notifier).exportArchiveAsZip();
      await Share.shareXFiles([XFile(file.path)]);
      ref.read(toastProvider.notifier).show('app.toasts.archiveExported'.tr());
    } catch (e) {
      ref.read(toastProvider.notifier).show(
            'app.toasts.exportFailed'.tr(namedArgs: {'error': '$e'}),
            ToastType.err,
          );
    }
  }

  Future<void> _handleImport(File zipFile) async {
    try {
      await ref.read(memoriesProvider.notifier).importArchiveFromZip(zipFile);
      ref.read(toastProvider.notifier).show('app.toasts.archiveImported'.tr());
    } catch (e) {
      ref.read(toastProvider.notifier).show(
            'app.toasts.importFailed'.tr(namedArgs: {'error': '$e'}),
            ToastType.err,
          );
    }
  }

  Future<void> _handleReset() async {
    await ref.read(memoriesProvider.notifier).resetArchive();
    ref.read(toastProvider.notifier).show('app.toasts.memoryForgotten'.tr());
  }

  @override
  Widget build(BuildContext context) {
    final memoriesState = ref.watch(memoriesProvider);

    if (memoriesState.isLoading) {
      return const ColoredBox(color: Colors.black, child: Center(child: CircularProgressIndicator()));
    }

    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        children: [
          IndexedStack(
            index: _stage.index,
            children: [
              LandingScreen(
                hasMemories: memoriesState.hasMemories,
                active: _stage == _Stage.landing,
                onEnter: () => setState(() => _stage = _Stage.constellation),
              ),
              ConstellationScreen(
                onMemorySelect: _selectMemory,
                onAddMemory: () => setState(() => _showAddModal = true),
              ),
              _currentMemoryId == null
                  ? const SizedBox.shrink()
                  : MemoryViewScreen(
                      memoryId: _currentMemoryId!,
                      onOpenGift: (memory) => setState(() => _giftMemory = memory),
                      onDeleted: _backToConstellation,
                    ),
            ],
          ),

          // Header: back button (memory stage only) + hamburger, everywhere
          // except landing (which has its own overlay menu button, matching
          // web's separate treatment of the landing screen's chrome).
          if (_stage != _Stage.landing)
            SafeArea(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    if (_stage == _Stage.memory)
                      _HeaderIconButton(icon: Icons.arrow_back, matchTextDirection: true, onTap: _backToConstellation)
                    else
                      const SizedBox(width: 40),
                    _HeaderIconButton(icon: Icons.menu, onTap: () => setState(() => _showMenu = true)),
                  ],
                ),
              ),
            )
          else
            SafeArea(
              child: Align(
                alignment: AlignmentDirectional.topEnd,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: _HeaderIconButton(icon: Icons.menu, onTap: () => setState(() => _showMenu = true)),
                ),
              ),
            ),

          if (_showAddModal) AddMemoryModal(onClose: () => setState(() => _showAddModal = false)),

          if (_showMenu)
            MenuDrawer(
              onClose: () => setState(() => _showMenu = false),
              onAddMemory: () => setState(() => _showAddModal = true),
              onExport: _handleExport,
              onImport: _handleImport,
              onReset: _handleReset,
              onBackToLanding: () => setState(() {
                _stage = _Stage.landing;
                _currentMemoryId = null;
              }),
              onAbout: () => setState(() => _showAbout = true),
              hasMemories: memoriesState.hasMemories,
            ),

          if (_showAbout) AboutModal(onClose: () => setState(() => _showAbout = false)),

          if (_giftMemory != null)
            GiftScreen(memory: _giftMemory!, onClose: () => setState(() => _giftMemory = null)),

          const ToastOverlay(),
        ],
      ),
    );
  }
}

class _HeaderIconButton extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;
  final bool matchTextDirection;
  const _HeaderIconButton({required this.icon, required this.onTap, this.matchTextDirection = false});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.black.withOpacity(0.3),
      shape: const CircleBorder(),
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: SizedBox(
          width: 40,
          height: 40,
          child: Icon(icon, size: 18, color: Colors.white.withOpacity(0.7), textDirection: matchTextDirection ? ui.TextDirection.rtl : ui.TextDirection.ltr),
        ),
      ),
    );
  }
}
