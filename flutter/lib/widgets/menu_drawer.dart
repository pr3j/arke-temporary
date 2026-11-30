// lib/widgets/menu_drawer.dart
// Ported from App.tsx's MenuDrawer: right-side sliding panel, hamburger menu.

import 'dart:io';
import 'dart:ui' as ui;

import 'package:easy_localization/easy_localization.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';

class _Lang {
  final String code;
  final String label;
  final bool rtl;
  const _Lang(this.code, this.label, {this.rtl = false});
}

const _kLangs = [
  _Lang('en', 'EN'),
  _Lang('fa', 'FA', rtl: true),
  _Lang('de', 'DE'),
  _Lang('ar', 'AR', rtl: true),
  _Lang('tr', 'TR'),
];

class MenuDrawer extends StatefulWidget {
  final VoidCallback onClose;
  final VoidCallback onAddMemory;
  final VoidCallback onExport;
  final void Function(File) onImport;
  final VoidCallback onReset;
  final VoidCallback onBackToLanding;
  final VoidCallback onAbout;
  final bool hasMemories;

  const MenuDrawer({
    super.key,
    required this.onClose,
    required this.onAddMemory,
    required this.onExport,
    required this.onImport,
    required this.onReset,
    required this.onBackToLanding,
    required this.onAbout,
    required this.hasMemories,
  });

  @override
  State<MenuDrawer> createState() => _MenuDrawerState();
}

class _MenuDrawerState extends State<MenuDrawer> {
  bool _showLang = false;

  Future<void> _pickImportFile() async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['zip'],
    );
    final path = result?.files.single.path;
    if (path != null) {
      widget.onImport(File(path));
      widget.onClose();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        GestureDetector(
          onTap: widget.onClose,
          child: Container(color: AppColors.background.withOpacity(0.6)),
        ),
        Align(
          alignment: AlignmentDirectional.centerEnd,
          child: Container(
            width: 288,
            height: double.infinity,
            decoration: BoxDecoration(
              color: const Color(0xF2000000),
              border: BorderDirectional(start: BorderSide(color: AppColors.white10)),
            ),
            child: SafeArea(
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('app.menu'.tr(), style: AppTextStyles.title),
                        _CloseButton(onTap: widget.onClose),
                      ],
                    ),
                  ),
                  Container(height: 1, color: AppColors.white05),
                  Expanded(
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          _MenuBtn(
                            icon: '+',
                            label: 'app.addMemory'.tr(),
                            onTap: () {
                              widget.onAddMemory();
                              widget.onClose();
                            },
                          ),
                          if (widget.hasMemories)
                            _MenuBtn(
                              icon: '↓',
                              label: 'app.exportArchive'.tr(),
                              onTap: () {
                                widget.onExport();
                                widget.onClose();
                              },
                            ),
                          _MenuBtn(icon: '↑', label: 'app.importArchive'.tr(), onTap: _pickImportFile),
                          _MenuBtn(
                            icon: '🌀',
                            label: 'app.backToBlackHole'.tr(),
                            onTap: () {
                              widget.onBackToLanding();
                              widget.onClose();
                            },
                          ),
                          const SizedBox(height: 8),
                          _MenuBtn(
                            icon: '🌐',
                            label: '${'app.language'.tr()} · ${_currentLangLabel(context)}',
                            onTap: () => setState(() => _showLang = !_showLang),
                          ),
                          if (_showLang) _LangPicker(onPicked: () => setState(() => _showLang = false)),
                          const SizedBox(height: 24),
                          Container(height: 1, color: AppColors.white05),
                          const SizedBox(height: 8),
                          if (widget.hasMemories)
                            _MenuBtn(
                              icon: '⚠',
                              label: 'app.resetArchive'.tr(),
                              danger: true,
                              onTap: () => _confirmReset(context),
                            ),
                          _MenuBtn(
                            icon: 'ℹ',
                            label: 'app.about.menuLabel'.tr(),
                            onTap: () {
                              widget.onAbout();
                              widget.onClose();
                            },
                          ),
                        ],
                      ),
                    ),
                  ),
                  Container(height: 1, color: AppColors.white05),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                    child: Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Text('app.tagline'.tr(), style: AppTextStyles.mono(fontSize: 10, color: AppColors.white15)),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  String _currentLangLabel(BuildContext context) {
    final code = context.locale.languageCode;
    for (final l in _kLangs) {
      if (l.code == code) return l.label;
    }
    return 'EN';
  }

  Future<void> _confirmReset(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AppColors.surface,
        content: Text('app.confirmResetArchive'.tr(), style: AppTextStyles.body),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Text('Cancel', style: AppTextStyles.mono(fontSize: 12, color: AppColors.white50))),
          TextButton(onPressed: () => Navigator.pop(context, true), child: Text('Delete', style: AppTextStyles.mono(fontSize: 12, color: const Color(0xFFF87171)))),
        ],
      ),
    );
    if (confirmed == true) {
      widget.onReset();
      widget.onClose();
    }
  }
}

class _MenuBtn extends StatelessWidget {
  final String icon;
  final String label;
  final VoidCallback onTap;
  final bool danger;

  const _MenuBtn({required this.icon, required this.label, required this.onTap, this.danger = false});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              SizedBox(
                width: 16,
                child: Text(icon, textAlign: TextAlign.center, style: TextStyle(color: (danger ? Colors.red : AppColors.white50).withOpacity(0.6))),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  label,
                  style: AppTextStyles.mono(fontSize: 12, color: danger ? const Color(0x99F87171) : AppColors.white50),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LangPicker extends StatelessWidget {
  final VoidCallback onPicked;
  const _LangPicker({required this.onPicked});

  @override
  Widget build(BuildContext context) {
    final current = context.locale.languageCode;
    return Container(
      margin: const EdgeInsetsDirectional.only(start: 8, top: 4),
      decoration: BoxDecoration(color: AppColors.white05, borderRadius: BorderRadius.circular(12)),
      clipBehavior: Clip.antiAlias,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final l in _kLangs)
            Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () {
                  context.setLocale(Locale(l.code));
                  onPicked();
                },
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  child: Directionality(
                    textDirection: l.rtl ? ui.TextDirection.rtl : ui.TextDirection.ltr,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'app.languages.${l.code}'.tr(),
                          style: AppTextStyles.mono(fontSize: 12, color: current == l.code ? AppColors.white80 : AppColors.white40),
                        ),
                        Text(l.label, style: AppTextStyles.mono(fontSize: 12, color: AppColors.white20)),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _CloseButton extends StatelessWidget {
  final VoidCallback onTap;
  const _CloseButton({required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.white05,
      shape: const CircleBorder(),
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: SizedBox(
          width: 28,
          height: 28,
          child: Center(child: Text('✕', style: AppTextStyles.mono(fontSize: 13, color: AppColors.white50))),
        ),
      ),
    );
  }
}
