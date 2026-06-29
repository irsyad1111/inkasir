import React from 'react';
import { Text } from 'react-native';
import { OpaqueColorValue, StyleProp, TextStyle } from 'react-native';

/**
 * Unicode code points VERIFIED directly from the TTF files via fontTools:
 *
 * solid-rounded  (uicons-solid-rounded.ttf):
 *   fi-sr-house-user → U+E89E  ✓
 *
 * solid-straight (uicons-solid-straight.ttf):
 *   fi-ss-home       → U+E866  ✓
 *   fi-ss-shop       → U+EDCA  ✓
 *   fi-ss-boxes      → U+E220  ✓
 *   fi-ss-house-user → U+E89E  ✓
 */
const ICON_MAP: Record<string, { font: string; code: number }> = {
  'home':       { font: 'uicons-solid-straight',  code: 0xe866 },  // fi-ss-home
  'shop':       { font: 'uicons-solid-straight',  code: 0xedca },  // fi-ss-shop
  'boxes':      { font: 'uicons-solid-straight',  code: 0xe220 },  // fi-ss-boxes
  'house-user': { font: 'uicons-solid-straight',  code: 0xe89e },  // fi-ss-house-user
};

export type FlaticonName = 'home' | 'shop' | 'boxes' | 'house-user';

interface FlaticonProps {
  name: FlaticonName;
  size?: number;
  color?: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
}

export default function Flaticon({ name, size = 24, color = '#8A7A71', style }: FlaticonProps) {
  const icon = ICON_MAP[name];
  if (!icon) return null;

  return (
    <Text
      style={[
        {
          fontFamily: icon.font,
          fontSize: size,
          color: color as string,
          includeFontPadding: false,
          lineHeight: size + 4,
        },
        style,
      ]}
    >
      {String.fromCodePoint(icon.code)}
    </Text>
  );
}
