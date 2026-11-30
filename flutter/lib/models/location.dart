// lib/models/location.dart
// Mirrors web/src/types/index.ts's Location.

class MemoryLocation {
  final String name;
  final double lat;
  final double lng;

  const MemoryLocation({required this.name, required this.lat, required this.lng});

  Map<String, dynamic> toJson() => {'name': name, 'lat': lat, 'lng': lng};

  factory MemoryLocation.fromJson(Map<String, dynamic> json) {
    return MemoryLocation(
      name: json['name'] as String,
      lat: (json['lat'] as num).toDouble(),
      lng: (json['lng'] as num).toDouble(),
    );
  }
}
