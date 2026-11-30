// lib/utils/link_utils.dart
//
// Ported from web/src/components/memory/MemoryView.tsx's detectLink() and
// fetchOG(). fetchOG is the app's one documented network exception (see
// README's "data privacy" table and ARCHITECTURE.md) — it only runs for a
// generic (non-YouTube/Vimeo/image/video) link the user explicitly pastes,
// only for that one URL, through the same public CORS proxy the web app
// uses (api.allorigins.win). Nothing else in this app makes a network
// request.

import 'dart:convert';

import 'package:http/http.dart' as http;

import '../models/link_preview.dart';

final RegExp _kYoutube = RegExp(r'(?:youtube\.com/watch\?v=|youtu\.be/)([a-zA-Z0-9_-]{11})');
final RegExp _kVimeo = RegExp(r'vimeo\.com/(\d+)');
final RegExp _kImageExt = RegExp(r'\.(jpe?g|png|gif|webp|svg)(\?.*)?$', caseSensitive: false);
final RegExp _kVideoExt = RegExp(r'\.(mp4|webm|ogg|mov)(\?.*)?$', caseSensitive: false);

/// Classifies a pasted URL the same way web's detectLink() does — checked
/// before any network request, so YouTube/Vimeo/image/video links never
/// trigger the OG fetch below.
LinkPreview detectLink(String url) {
  final yt = _kYoutube.firstMatch(url);
  if (yt != null) return LinkPreview(url: url, type: LinkType.youtube, embedId: yt.group(1));
  final vm = _kVimeo.firstMatch(url);
  if (vm != null) return LinkPreview(url: url, type: LinkType.vimeo, embedId: vm.group(1));
  if (_kImageExt.hasMatch(url)) return LinkPreview(url: url, type: LinkType.image);
  if (_kVideoExt.hasMatch(url)) return LinkPreview(url: url, type: LinkType.video);
  return LinkPreview(url: url, type: LinkType.link);
}

String _hostFor(String url) {
  try {
    return Uri.parse(url).host.replaceFirst('www.', '');
  } catch (_) {
    return url;
  }
}

final RegExp _kTitleTag = RegExp(r'<title[^>]*>([^<]+)<', caseSensitive: false);
final RegExp _kOgImageA = RegExp(r'property="og:image"[^>]*content="([^"]+)"', caseSensitive: false);
final RegExp _kOgImageB = RegExp(r'content="([^"]+)"[^>]*property="og:image"', caseSensitive: false);
final RegExp _kDescA = RegExp(r'name="description"[^>]*content="([^"]+)"', caseSensitive: false);
final RegExp _kDescB = RegExp(r'property="og:description"[^>]*content="([^"]+)"', caseSensitive: false);
// Content-before-attribute variants, matching the pattern _kOgImageB
// already covers for images. Added after the RN port's unit tests (see
// arke_native's src/__tests__/fetchOG.test.ts) caught that the
// description extraction had no such fallback at all — _kDescA/_kDescB
// only handle name/property-before-content, so a page whose meta tag
// happens to write `content="..." name="description"` (a common enough
// attribute-order variant across different sites/CMSes) silently lost its
// description. Same underlying regex set as web's fetchOG, which has the
// same gap.
final RegExp _kDescC = RegExp(r'content="([^"]+)"[^>]*name="description"', caseSensitive: false);
final RegExp _kDescD = RegExp(r'content="([^"]+)"[^>]*property="og:description"', caseSensitive: false);

/// Fetches a generic link's title/description/preview image through
/// api.allorigins.win, same as web's fetchOG(). Falls back to just the
/// hostname on any failure (timeout, non-2xx, malformed URL) — a generic
/// link card is still useful with only that.
Future<LinkPreview> fetchOG(String url) async {
  try {
    final proxied = Uri.parse('https://api.allorigins.win/get?url=${Uri.encodeComponent(url)}');
    final res = await http.get(proxied).timeout(const Duration(seconds: 5));
    final decoded = jsonDecode(res.body) as Map<String, dynamic>;
    final html = decoded['contents'] as String? ?? '';
    final title = _kTitleTag.firstMatch(html)?.group(1)?.trim();
    final image = _kOgImageA.firstMatch(html)?.group(1) ?? _kOgImageB.firstMatch(html)?.group(1);
    final description = _kDescA.firstMatch(html)?.group(1) ?? _kDescB.firstMatch(html)?.group(1) ?? _kDescC.firstMatch(html)?.group(1) ?? _kDescD.firstMatch(html)?.group(1);
    return LinkPreview(
      url: url,
      title: title ?? url,
      description: description,
      image: image,
      siteName: _hostFor(url),
      type: LinkType.link,
    );
  } catch (_) {
    return LinkPreview(url: url, title: _hostFor(url), type: LinkType.link);
  }
}
