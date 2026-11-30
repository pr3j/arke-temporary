// lib/models/reply.dart
//
// Mirrors web/src/types/index.ts's Reply, with one deliberate difference:
// web stores `images` as base64 data URLs (fine for a localStorage blob in
// a browser); here `imagePaths` holds relative local file paths instead.
// Keeping megabytes of base64 text in a JSON index that gets parsed on
// every app launch is slow and memory-heavy on a phone — actual files on
// disk, referenced by path, are cheap to list and only get read when an
// image is actually displayed.
//
// The translation between this local shape and the web-compatible
// base64-embedded archive format lives in lib/data/arke_repository.dart
// (toArchiveJson / fromArchiveJson), not here — these model classes stay
// pure data with no file-system dependency.

import 'link_preview.dart';

class Reply {
  final String id;
  final String content;
  final DateTime timestamp;
  final int layer;
  final String? parentReplyId;
  final List<String> imagePaths;
  final List<LinkPreview> links;

  const Reply({
    required this.id,
    required this.content,
    required this.timestamp,
    required this.layer,
    this.parentReplyId,
    this.imagePaths = const [],
    this.links = const [],
  });

  Reply copyWith({
    String? content,
    DateTime? timestamp,
    int? layer,
    String? parentReplyId,
    List<String>? imagePaths,
    List<LinkPreview>? links,
  }) {
    return Reply(
      id: id,
      content: content ?? this.content,
      timestamp: timestamp ?? this.timestamp,
      layer: layer ?? this.layer,
      parentReplyId: parentReplyId ?? this.parentReplyId,
      imagePaths: imagePaths ?? this.imagePaths,
      links: links ?? this.links,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'content': content,
        'timestamp': timestamp.toIso8601String(),
        'layer': layer,
        if (parentReplyId != null) 'parentReplyId': parentReplyId,
        'imagePaths': imagePaths,
        'links': links.map((l) => l.toJson()).toList(),
      };

  factory Reply.fromJson(Map<String, dynamic> json) {
    return Reply(
      id: json['id'] as String,
      content: json['content'] as String,
      timestamp: DateTime.parse(json['timestamp'] as String),
      layer: json['layer'] as int,
      parentReplyId: json['parentReplyId'] as String?,
      imagePaths: (json['imagePaths'] as List<dynamic>?)?.cast<String>() ?? const [],
      links: (json['links'] as List<dynamic>?)
              ?.map((l) => LinkPreview.fromJson(l as Map<String, dynamic>))
              .toList() ??
          const [],
    );
  }
}
