// lib/providers/repository_providers.dart
//
// MediaStore/ArkERepository/MoodRepository all need async setup (opening
// Hive boxes, resolving the documents directory) that has to happen once,
// before runApp — not lazily inside the provider graph. So main.dart does
// that setup up front and provides the already-built instances via
// ProviderScope(overrides: [...]) at startup; these plain Provider<T>
// declarations exist to be overridden, not to construct anything
// themselves. Reading one of these without an override is a programming
// error (missing override in main.dart), hence the UnimplementedError.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/arke_repository.dart';
import '../data/media_store.dart';
import '../data/mood_repository.dart';

final mediaStoreProvider = Provider<MediaStore>((ref) {
  throw UnimplementedError('mediaStoreProvider must be overridden in main.dart after MediaStore() is constructed');
});

final arkERepositoryProvider = Provider<ArkERepository>((ref) {
  throw UnimplementedError('arkERepositoryProvider must be overridden in main.dart after ArkERepository.open()');
});

final moodRepositoryProvider = Provider<MoodRepository>((ref) {
  throw UnimplementedError('moodRepositoryProvider must be overridden in main.dart after MoodRepository.open()');
});
