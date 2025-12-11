const HISTORY_KEY = "ai_copy_history";
const EXPIRY_MINUTES = 15;

export function loadHistory() {
  const raw = localStorage.getItem(HISTORY_KEY);
  if (!raw) return [];

  const items = JSON.parse(raw);

  const cutoff = Date.now() - EXPIRY_MINUTES * 60 * 1000;

  // Remove expired
  const filtered = items.filter(item => item.timestamp > cutoff);

  // Save cleaned list
  localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered));

  return filtered;
}

export function addToHistory(entry) {
  let items = loadHistory(); // auto-clean occurs here

  // ❌ Prevent duplicates (same headline + body + tone + type)
  const exists = items.some(
    h =>
      h.headline === entry.headline &&
      h.body === entry.body &&
      h.tone === entry.tone &&
      h.type === entry.type &&
      h.segmentName === entry.segmentName
  );

  if (exists) {
    return; // Skip saving duplicate
  }

  items.push({
    ...entry,
    timestamp: Date.now(),
  });

  localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
}

export function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
}
