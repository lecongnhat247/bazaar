export type Suggestion = {
  kind: "product" | "category" | "brand" | "attribute";
  label: string;
};

export function remember(current: string[], query: string): string[] {
  const trimmed = query.trim().replace(/\s+/g, " ");
  if (trimmed.length < 2 || trimmed.length > 80) {
    return current;
  }
  return [trimmed, ...current.filter((item) => item.toLowerCase() !== trimmed.toLowerCase())].slice(0, 6);
}

export function splitHighlight(text: string, query: string): { text: string; match: boolean }[] {
  const needle = query.trim();
  if (!text) {
    return [];
  }
  if (!needle) {
    return [{ text, match: false }];
  }
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text
    .split(new RegExp(`(${escaped})`, "ig"))
    .filter((part) => part.length > 0)
    .map((part) => ({ text: part, match: part.toLowerCase() === needle.toLowerCase() }));
}
