// lib/models/link_preview.dart
// Mirrors web/src/types/index.ts's LinkPreview exactly.

enum LinkType { youtube, vimeo, image, video, link }

extension LinkTypeJson on LinkType {
  String get wireValue => name;

  static LinkType fromWire(String value) {
    return LinkType.values.firstWhere(
      (t) => t.wireValue == value,
      orElse: () => LinkType.link,
    );
  }
}

class LinkPreview {
  final String url;
  final String? title;
  final String? description;
  final String? image;
  final String? siteName;
  final LinkType type;
  final String? embedId;

  const LinkPreview({
    required this.url,
    this.title,
    this.description,
    this.image,
    this.siteName,
    required this.type,
    this.embedId,
  });

  Map<String, dynamic> toJson() => {
        'url': url,
        if (title != null) 'title': title,
        if (description != null) 'description': description,
        if (image != null) 'image': image,
        if (siteName != null) 'siteName': siteName,
        'type': type.wireValue,
        if (embedId != null) 'embedId': embedId,
      };

  factory LinkPreview.fromJson(Map<String, dynamic> json) {
    return LinkPreview(
      url: json['url'] as String,
      title: json['title'] as String?,
      description: json['description'] as String?,
      image: json['image'] as String?,
      siteName: json['siteName'] as String?,
      type: LinkTypeJson.fromWire(json['type'] as String? ?? 'link'),
      embedId: json['embedId'] as String?,
    );
  }
}
