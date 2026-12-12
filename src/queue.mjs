// Picks the next episode nothing has published yet. Pure, so it can be tested.
export function nextEpisode(ids, published) {
  const done = new Set(published || []);
  return ids.find((id) => !done.has(id)) || null;
}
