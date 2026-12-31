const letters = new Intl.Segmenter("en", { granularity: "grapheme" });

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.filter((_, index) => index === 0 || index === parts.length - 1)
    .map((part) => letters.segment(part).containing(0)?.segment ?? "")
    .join("").toUpperCase();
}
