// lib/main.dart
//
// Bootstrap, mirroring what App.tsx + main.tsx do together on web: init
// storage, load the archive, then render a stage machine that swaps
// between landing / constellation / memory. The async setup (Hive boxes,
// MediaStore's documents-directory resolution) happens once here, before
// runApp — see lib/providers/repository_providers.dart's header for why
// that's a deliberate choice over lazy/async providers.

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';

import 'data/arke_repository.dart';
import 'data/media_store.dart';
import 'data/mood_repository.dart';
import 'providers/repository_providers.dart';
import 'screens/app_shell.dart';
import 'theme/app_colors.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await EasyLocalization.ensureInitialized();
  await Hive.initFlutter();

  final media = MediaStore();
  final arkERepository = await ArkERepository.open(media);
  final moodRepository = await MoodRepository.open();

  runApp(
    EasyLocalization(
      supportedLocales: const [
        Locale('en'),
        Locale('de'),
        Locale('tr'),
        Locale('fa'),
        Locale('ar'),
      ],
      path: 'assets/translations',
      fallbackLocale: const Locale('en'),
      // fa/ar get RTL for free from Flutter's own Directionality resolution
      // based on the active locale — no separate RTL flag needed here,
      // matching how the web app's <html dir="rtl"> switch works.
      child: ProviderScope(
        overrides: [
          mediaStoreProvider.overrideWithValue(media),
          arkERepositoryProvider.overrideWithValue(arkERepository),
          moodRepositoryProvider.overrideWithValue(moodRepository),
        ],
        child: const ArkEApp(),
      ),
    ),
  );
}

class ArkEApp extends StatelessWidget {
  const ArkEApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ARK-E',
      debugShowCheckedModeBanner: false,
      localizationsDelegates: context.localizationDelegates,
      supportedLocales: context.supportedLocales,
      locale: context.locale,
      theme: ThemeData(
        useMaterial3: true,
        brightness: Brightness.dark,
        scaffoldBackgroundColor: AppColors.background,
        colorScheme: ColorScheme.fromSeed(
          seedColor: AppColors.white50,
          brightness: Brightness.dark,
          surface: AppColors.background,
        ),
        splashFactory: NoSplash.splashFactory,
        highlightColor: Colors.transparent,
      ),
      home: const AppShell(),
    );
  }
}
