import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { Button, ProductImage, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { pickAndUploadProductImage, pickAndUploadProductImages } from '@/lib/images';

export const MAX_PHOTOS = 8;

/** Product photos for admin forms: the first is the main photo. */
export function PhotoManager({ urls, onChange }: { urls: string[]; onChange: (urls: string[]) => void }) {
  const c = useColors();
  const [busy, setBusy] = useState<'one' | 'many' | null>(null);
  const room = MAX_PHOTOS - urls.length;

  async function add(mode: 'one' | 'many') {
    setBusy(mode);
    try {
      const added = mode === 'one' ? [await pickAndUploadProductImage()].filter((u): u is string => !!u) : await pickAndUploadProductImages(room);
      if (added.length) onChange([...urls, ...added]);
    } catch (e) {
      Alert.alert('Upload failed', toError(e).message);
    } finally {
      setBusy(null);
    }
  }

  function makeMain(i: number) {
    onChange([urls[i], ...urls.filter((_, k) => k !== i)]);
  }

  return (
    <View style={{ gap: 8 }}>
      <T variant="small">
        Photos ({urls.length}/{MAX_PHOTOS}). Tap a photo to make it the main one.
      </T>
      {urls.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {urls.map((u, i) => (
            <View key={`${i}:${u}`}>
              <Pressable onPress={() => makeMain(i)} accessibilityLabel={i === 0 ? 'Main photo' : `Make photo ${i + 1} the main photo`}>
                <ProductImage uri={u} size={96} style={{ borderWidth: i === 0 ? 2.5 : 0, borderColor: c.tint }} />
              </Pressable>
              {i === 0 ? (
                <T variant="small" style={{ textAlign: 'center', color: c.tint, fontWeight: '700' }}>
                  Main
                </T>
              ) : null}
              <Pressable
                onPress={() => onChange(urls.filter((_, k) => k !== i))}
                hitSlop={6}
                accessibilityLabel={`Remove photo ${i + 1}`}
                style={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: 'rgba(0,0,0,0.6)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <T style={{ color: '#fff', fontWeight: '700', lineHeight: 18 }}>×</T>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}
      {room > 0 ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Add photo (crop)" variant="secondary" loading={busy === 'one'} disabled={!!busy} onPress={() => add('one')} style={{ flex: 1 }} />
          <Button title="Add several" variant="secondary" loading={busy === 'many'} disabled={!!busy} onPress={() => add('many')} style={{ flex: 1 }} />
        </View>
      ) : null}
    </View>
  );
}
