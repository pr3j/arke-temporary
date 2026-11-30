import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ark_e/theme/app_colors.dart';

void main() {
  test('AppColors parses hex strings', () {
    expect(AppColors.fromHex('#1F5A59'), const Color(0xFF1F5A59));
  });
}
