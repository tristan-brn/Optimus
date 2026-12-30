// [Atlas] A26 : une lettre par entrée des menus clic droit, visible à droite ; appuyer sur la lettre choisit
// l'entrée, sans passer par la souris.

/** Choisit une lettre distincte par entrée d'un même niveau : d'abord l'initiale d'un mot, sinon une autre. */
export function menuLetters(labels: ReadonlyArray<string>): Array<string | null> {
  const used = new Set<string>();
  return labels.map((label) => {
    const words = label.split(/\s+/).map((word) => word.replace(/[^\p{L}\p{N}]/gu, ""));
    const initials = words.map((word) => word[0] ?? "");
    const others = [...label.replace(/[^\p{L}\p{N}]/gu, "")];
    const letter = [...initials, ...others].find((c) => c !== "" && !used.has(c.toUpperCase()));
    if (letter === undefined) return null;
    used.add(letter.toUpperCase());
    return letter.toUpperCase();
  });
}
