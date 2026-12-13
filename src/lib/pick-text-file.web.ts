import * as DocumentPicker from 'expo-document-picker';

/** Lets the user pick a CSV file and returns its text, or null if they cancel. */
export async function pickTextFile(): Promise<{ name: string; text: string } | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', '.csv', 'text/plain'] });
  if (res.canceled || !res.assets[0]) return null;
  const asset = res.assets[0];
  const text = asset.file ? await asset.file.text() : await (await fetch(asset.uri)).text();
  return { name: asset.name, text };
}
