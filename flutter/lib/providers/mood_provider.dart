// lib/providers/mood_provider.dart
//
// Reactive wrapper around MoodRepository, mirroring useMoods.ts's public
// interface (allMoods/customMoods/addMood/editMood/deleteMood).

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/mood_repository.dart';
import '../models/mood.dart';
import 'repository_providers.dart';

class MoodsNotifier extends StateNotifier<List<MoodDefinition>> {
  final MoodRepository _repo;

  MoodsNotifier(this._repo) : super(const []) {
    state = _repo.allMoods;
  }

  /// Returns the new mood's value so callers can auto-select it, same as
  /// the web app's AddMemoryModal/EditMemoryModal do.
  Future<String> addMood({required String label, required String emoji, required String color}) async {
    final value = await _repo.addMood(label: label, emoji: emoji, color: color);
    state = _repo.allMoods;
    return value;
  }

  Future<void> editMood(String value, {String? label, String? emoji, String? color}) async {
    await _repo.editMood(value, label: label, emoji: emoji, color: color);
    state = _repo.allMoods;
  }

  Future<void> deleteMood(String value) async {
    await _repo.deleteMood(value);
    state = _repo.allMoods;
  }
}

final moodsProvider = StateNotifierProvider<MoodsNotifier, List<MoodDefinition>>((ref) {
  return MoodsNotifier(ref.watch(moodRepositoryProvider));
});
