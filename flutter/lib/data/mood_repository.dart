// lib/data/mood_repository.dart
//
// Pure data-access layer, ported from web's useMoods.ts. No Flutter/Riverpod
// dependency here on purpose — the reactive wrapper for the UI lives in
// lib/providers/mood_provider.dart (not written yet) so this stays easy to
// reason about (and test) on its own.
//
// One Hive box, one entry per custom mood, keyed by the mood's `value` slug
// — an edit or delete only touches its own record, unlike web's
// localStorage approach of rewriting one JSON array on every change.

import 'dart:convert';

import 'package:hive/hive.dart';

import '../models/mood.dart';

const String kCustomMoodsBoxName = 'custom_moods';

class MoodRepository {
  final Box<String> _box;

  MoodRepository(this._box);

  static Future<MoodRepository> open() async {
    final box = await Hive.openBox<String>(kCustomMoodsBoxName);
    return MoodRepository(box);
  }

  List<MoodDefinition> get customMoods {
    return _box.values.map((raw) => MoodDefinition.fromJson(jsonDecode(raw) as Map<String, dynamic>)).toList();
  }

  /// Default moods + custom moods, same order as web's `allMoods`
  /// (defaults first, customs appended).
  List<MoodDefinition> get allMoods => [...kDefaultMoods, ...customMoods];

  /// Same slugify rule as web's addMood: lowercase, non-alphanumeric runs
  /// collapsed to a single '-', leading/trailing '-' trimmed, falling back
  /// to a timestamp-based id if that leaves nothing (e.g. an emoji-only or
  /// symbols-only label).
  String _slugify(String label) {
    var slug = label.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-');
    slug = slug.replaceAll(RegExp(r'^-+'), '').replaceAll(RegExp(r'-+$'), '');
    if (slug.isEmpty) {
      slug = 'mood-${DateTime.now().millisecondsSinceEpoch.toRadixString(36)}';
    }
    return slug;
  }

  /// Returns the new mood's `value` so the caller can auto-select it, same
  /// as web's AddMemoryModal/EditMemoryModal do after creating a mood.
  Future<String> addMood({required String label, required String emoji, required String color}) async {
    final value = _slugify(label);
    final mood = MoodDefinition(value: value, label: label, emoji: emoji, color: color, isCustom: true);
    await _box.put(value, jsonEncode(mood.toJson()));
    return value;
  }

  Future<void> editMood(String value, {String? label, String? emoji, String? color}) async {
    final raw = _box.get(value);
    if (raw == null) return;
    final existing = MoodDefinition.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    final updated = existing.copyWith(label: label, emoji: emoji, color: color);
    await _box.put(value, jsonEncode(updated.toJson()));
  }

  Future<void> deleteMood(String value) async {
    await _box.delete(value);
  }
}
