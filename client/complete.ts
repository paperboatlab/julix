// The console's Tab: the text with a completion in place of what it completes (`from`..`to`), or null to leave it.

/** One match goes in whatever its length (`\pi` → π is shorter: julix#136); several, what they all start with, when that
 *  adds to what was typed. */
export function completed(input: string, from: number, to: number, labels: string[]): string | null {
  if (!labels.length) return null;
  const common = labels.reduce((a, b) => {
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(0, i);
  });
  const insert = labels.length === 1 ? labels[0] : common,
    typed = input.slice(from, to);
  if (insert === typed || (labels.length > 1 && insert.length <= typed.length)) return null;
  return input.slice(0, from) + insert + input.slice(to);
}
