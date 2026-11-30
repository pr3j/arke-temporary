// lib/models/mood.dart
//
// Mirrors web/src/types/index.ts's MoodDefinition + DEFAULT_MOODS exactly —
// same values, same colors, same emoji — so a mood picked on one platform
// looks identical on the other, and archives round-trip without translation.

class MoodDefinition {
  final String value;
  final String label;
  final String color; // hex string, e.g. '#4a6fa5'
  final String emoji;
  final bool isCustom;

  const MoodDefinition({
    required this.value,
    required this.label,
    required this.color,
    required this.emoji,
    this.isCustom = false,
  });

  MoodDefinition copyWith({
    String? value,
    String? label,
    String? color,
    String? emoji,
    bool? isCustom,
  }) {
    return MoodDefinition(
      value: value ?? this.value,
      label: label ?? this.label,
      color: color ?? this.color,
      emoji: emoji ?? this.emoji,
      isCustom: isCustom ?? this.isCustom,
    );
  }

  Map<String, dynamic> toJson() => {
        'value': value,
        'label': label,
        'color': color,
        'emoji': emoji,
        'isCustom': isCustom,
      };

  factory MoodDefinition.fromJson(Map<String, dynamic> json) {
    return MoodDefinition(
      value: json['value'] as String,
      label: json['label'] as String,
      color: json['color'] as String,
      emoji: json['emoji'] as String,
      isCustom: json['isCustom'] as bool? ?? false,
    );
  }

  @override
  bool operator ==(Object other) => other is MoodDefinition && other.value == value;

  @override
  int get hashCode => value.hashCode;
}

/// Same five defaults, same order, same hex values as web's DEFAULT_MOODS —
/// keep this list in sync with src/types/index.ts if that ever changes.
const List<MoodDefinition> kDefaultMoods = [
  MoodDefinition(value: 'melancholy', label: 'Melancholy', color: '#4a6fa5', emoji: '🌧'),
  MoodDefinition(value: 'quiet-joy', label: 'Quiet Joy', color: '#6bc577', emoji: '🌿'),
  MoodDefinition(value: 'golden-hour', label: 'Golden Hour', color: '#d4a53c', emoji: '🌅'),
  MoodDefinition(value: 'lonely-machine', label: 'Lonely Machine', color: '#9999bb', emoji: '🤖'),
  MoodDefinition(value: 'forgotten-detail', label: 'Forgotten Detail', color: '#c57bb5', emoji: '🔮'),
];
