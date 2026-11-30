// lib/widgets/rich_link_card.dart
//
// Ported from web/src/components/memory/MemoryView.tsx's RichLinkCard.
// One deliberate mobile adaptation: web embeds YouTube/Vimeo inline via an
// <iframe> once tapped. Flutter has no equivalent without adding a WebView
// dependency purely for this one feature, so tapping a video link here
// opens it in the device's browser/YouTube app via url_launcher (already a
// dependency for the About screen's credit links) instead of embedding
// inline. Image/generic link cards render exactly as on web.

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models/link_preview.dart';
import '../theme/app_colors.dart';
import '../theme/app_text_styles.dart';
import '../utils/link_utils.dart';

class RichLinkCard extends StatefulWidget {
  final LinkPreview link;
  const RichLinkCard({super.key, required this.link});

  @override
  State<RichLinkCard> createState() => _RichLinkCardState();
}

class _RichLinkCardState extends State<RichLinkCard> {
  late LinkPreview _og = widget.link;
  bool _ogLoaded = false;

  @override
  void initState() {
    super.initState();
    if (widget.link.type == LinkType.link && !_ogLoaded) {
      fetchOG(widget.link.url).then((data) {
        if (!mounted) return;
        setState(() {
          _og = data;
          _ogLoaded = true;
        });
      });
    }
  }

  Future<void> _open(String url) => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);

  @override
  Widget build(BuildContext context) {
    final link = widget.link;

    if (link.type == LinkType.image) {
      return GestureDetector(
        onTap: () => _open(link.url),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: Container(
            decoration: BoxDecoration(border: Border.all(color: AppColors.white10)),
            constraints: const BoxConstraints(maxHeight: 192),
            child: Image.network(
              link.url,
              fit: BoxFit.contain,
              errorBuilder: (_, __, ___) => const SizedBox.shrink(),
            ),
          ),
        ),
      );
    }

    if (link.type == LinkType.video) {
      return _VideoOrEmbedCard(
        onTap: () => _open(link.url),
        thumb: null,
        brandColor: AppColors.white30,
        label: link.url,
      );
    }

    if ((link.type == LinkType.youtube || link.type == LinkType.vimeo) && link.embedId != null) {
      final isYoutube = link.type == LinkType.youtube;
      final thumb = isYoutube ? 'https://img.youtube.com/vi/${link.embedId}/hqdefault.jpg' : null;
      final brandColor = isYoutube ? const Color(0xFFFF0000) : const Color(0xFF1AB7EA);
      final logo = isYoutube ? '▶ YouTube' : '▶ Vimeo';
      return _VideoOrEmbedCard(
        onTap: () => _open(link.url),
        thumb: thumb,
        brandColor: brandColor,
        label: _og.title ?? logo,
        sublabel: _og.description ?? logo,
      );
    }

    // generic link
    return GestureDetector(
      onTap: () => _open(link.url),
      child: Container(
        decoration: BoxDecoration(
          color: AppColors.white05.withOpacity(0.5),
          border: Border.all(color: AppColors.white10),
          borderRadius: BorderRadius.circular(12),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            if (_og.image != null)
              Image.network(
                _og.image!,
                height: 96,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => const SizedBox.shrink(),
              ),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (_og.siteName != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 2),
                      child: Text(_og.siteName!, style: AppTextStyles.mono(fontSize: 10, color: AppColors.white25)),
                    ),
                  Text(
                    _og.title ?? link.url,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.mono(fontSize: 12, color: AppColors.white65),
                  ),
                  if (_og.description != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Text(
                        _og.description!,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: AppTextStyles.mono(fontSize: 10, color: AppColors.white30),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _VideoOrEmbedCard extends StatelessWidget {
  final VoidCallback onTap;
  final String? thumb;
  final Color brandColor;
  final String label;
  final String? sublabel;

  const _VideoOrEmbedCard({required this.onTap, required this.thumb, required this.brandColor, required this.label, this.sublabel});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: Container(
          decoration: BoxDecoration(border: Border.all(color: AppColors.white10)),
          child: AspectRatio(
            aspectRatio: 16 / 9,
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (thumb != null)
                  Image.network(thumb!, fit: BoxFit.cover, errorBuilder: (_, __, ___) => Container(color: Colors.black45))
                else
                  Container(color: Colors.black45),
                Container(color: Colors.black26),
                Center(
                  child: Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(shape: BoxShape.circle, color: brandColor.withOpacity(0.8)),
                    child: const Icon(Icons.play_arrow, color: Colors.white, size: 26),
                  ),
                ),
                Align(
                  alignment: Alignment.bottomLeft,
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.fromLTRB(12, 20, 12, 10),
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.bottomCenter,
                        end: Alignment.topCenter,
                        colors: [Color(0xCC000000), Colors.transparent],
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppTextStyles.mono(fontSize: 12, color: AppColors.white80)),
                        if (sublabel != null)
                          Text(sublabel!, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppTextStyles.mono(fontSize: 10, color: AppColors.white40)),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
