// lib/models/memory.dart
//
// Mirrors web/src/types/index.ts's Memory. Same local-file-path reasoning
// as reply.dart: `photoPath`/`thumbnailPath` are relative paths under the
// app's media directory, not base64 data URLs. See reply.dart's header for
// the full explanation and where the archive-format translation happens.

import 'location.dart';
import 'reply.dart';

class Memory {
  final String id;
  final String photoPath;
  final String thumbnailPath;
  final String story; // HTML-lite: newlines as <br/>, sanitized on display
  final String mood;
  final MemoryLocation? location;
  final List<Reply> replies;
  final DateTime dateAdded;
  final int timesViewed;
  final DateTime? lastViewed;

  const Memory({
    required this.id,
    required this.photoPath,
    required this.thumbnailPath,
    required this.story,
    required this.mood,
    this.location,
    this.replies = const [],
    required this.dateAdded,
    this.timesViewed = 0,
    this.lastViewed,
  });

  Memory copyWith({
    String? photoPath,
    String? thumbnailPath,
    String? story,
    String? mood,
    MemoryLocation? location,
    bool clearLocation = false,
    List<Reply>? replies,
    int? timesViewed,
    DateTime? lastViewed,
  }) {
    return Memory(
      id: id,
      photoPath: photoPath ?? this.photoPath,
      thumbnailPath: thumbnailPath ?? this.thumbnailPath,
      story: story ?? this.story,
      mood: mood ?? this.mood,
      location: clearLocation ? null : (location ?? this.location),
      replies: replies ?? this.replies,
      dateAdded: dateAdded,
      timesViewed: timesViewed ?? this.timesViewed,
      lastViewed: lastViewed ?? this.lastViewed,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'photoPath': photoPath,
        'thumbnailPath': thumbnailPath,
        'story': story,
        'mood': mood,
        if (location != null) 'location': location!.toJson(),
        'replies': replies.map((r) => r.toJson()).toList(),
        'dateAdded': dateAdded.toIso8601String(),
        'timesViewed': timesViewed,
        if (lastViewed != null) 'lastViewed': lastViewed!.toIso8601String(),
      };

  factory Memory.fromJson(Map<String, dynamic> json) {
    return Memory(
      id: json['id'] as String,
      photoPath: json['photoPath'] as String,
      thumbnailPath: json['thumbnailPath'] as String,
      story: json['story'] as String,
      mood: json['mood'] as String,
      location: json['location'] != null
          ? MemoryLocation.fromJson(json['location'] as Map<String, dynamic>)
          : null,
      replies: (json['replies'] as List<dynamic>?)
              ?.map((r) => Reply.fromJson(r as Map<String, dynamic>))
              .toList() ??
          const [],
      dateAdded: DateTime.parse(json['dateAdded'] as String),
      timesViewed: json['timesViewed'] as int? ?? 0,
      lastViewed: json['lastViewed'] != null ? DateTime.parse(json['lastViewed'] as String) : null,
    );
  }
}
