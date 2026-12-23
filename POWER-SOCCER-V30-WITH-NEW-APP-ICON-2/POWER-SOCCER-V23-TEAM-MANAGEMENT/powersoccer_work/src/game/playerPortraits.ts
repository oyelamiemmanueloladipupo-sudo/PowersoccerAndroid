const portraitFiles = import.meta.glob('../assets/images/card_*_face_*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const portraitIndex = new Map<string, string>();
for (const [path, url] of Object.entries(portraitFiles)) {
  const match = path.match(/card_(.+?)_face_/i);
  if (match) portraitIndex.set(match[1].replace(/[^a-z0-9]/gi, '').toLowerCase(), url);
}

export function getPlayerPortraitUrl(playerName: string): string | undefined {
  const normalized = playerName.replace(/[^a-z0-9]/gi, '').toLowerCase();
  if (!normalized) return undefined;
  const exact = portraitIndex.get(normalized);
  if (exact) return exact;
  for (const [key, url] of portraitIndex) {
    if (normalized.includes(key) || key.includes(normalized)) return url;
  }
  const aliases: Record<string, string> = { cristianoronaldo: 'ronaldo', lionelmessi: 'messi', virgilvandijk: 'vandijk', kevindebruyne: 'debruyne' };
  const alias = aliases[normalized];
  return alias ? portraitIndex.get(alias) : undefined;
}
