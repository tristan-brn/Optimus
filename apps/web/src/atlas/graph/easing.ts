// [Atlas] A35 : les mouvements du graphe et de sa règle du temps.
// GIF 1,75 → 2,35 s : 1,28 → 0,27 rad/s, soit une constante de temps proche de 400 ms.
const COAST_TAU_MS = 400;
// Frein final après 1 s : la roue passe de 0,90 à 0,21 rad/s entre 13,43 et 13,78 s.
const BRAKE_START_MS = 1000;

// GIF 3,22 s : deux anneaux simultanés, demi-grands axes ≈ 8 et 14 px, puis 11 et 20 px.
const RING_RATIO = 11 / 20;
const RING_GROW_MS = 100;
// Contraste rouge moins bleu ≈ 111 et 61. Opacité absolue réduite pour les rafales.
const INNER_ALPHA = 0.6;
const OUTER_ALPHA = 0.32;
// Choix : fondu après 200 ms, la cible du GIF reste visible jusqu'à la coupe.
const FADE_START_MS = 200;
export const STRIKE_MS = 900;
// Choix : point en une image du GIF et trait déployé en deux intervalles à 10 commandes/s.
const FLASH_MS = 20;
const RISE_MS = 200;

// GIF vers 1,35 s : pic ≈ 1,6 rad/s. Durée de référence pour une rotation d'un radian.
const TURN_MS = 1.5 / 0.0016;
const MIN_TURN_MS = 200;

function clamp(x: number) {
  return Math.max(0, Math.min(1, x));
}

function smooth(x: number) {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
}

/**
 * @param velocity Vitesse au lâcher en rad/ms.
 * @param t Temps en ms depuis le lâcher.
 */
export function coast(velocity: number, t: number) {
  if (velocity === 0) return { angle: 0, velocity: 0, done: true };
  if (t <= 0) return { angle: 0, velocity, done: false };

  const elapsed = Math.min(t, BRAKE_START_MS);
  const speed = velocity * Math.exp(-elapsed / COAST_TAU_MS);
  const angle = -velocity * COAST_TAU_MS * Math.expm1(-elapsed / COAST_TAU_MS);
  // Frein linéaire tangent à l'exponentielle, intégré sur une constante de temps.
  const u = clamp((t - BRAKE_START_MS) / COAST_TAU_MS);
  return {
    angle: angle + speed * COAST_TAU_MS * u * (1 - u / 2),
    velocity: u === 1 ? 0 : speed * (1 - u),
    done: u === 1,
  };
}

/**
 * @param t Temps en ms depuis la commande.
 */
export function strike(t: number) {
  if (t <= 0) return { height: 0, heat: 0, dot: 0, rings: [] };
  if (t >= STRIKE_MS) return { height: 1, heat: 0, dot: 0, rings: [] };

  const flash = smooth(t / FLASH_MS);
  const fade = 1 - smooth((t - FADE_START_MS) / (STRIKE_MS - FADE_START_MS));
  const radius = 1 - (1 - clamp(t / RING_GROW_MS)) ** 6;
  const dot = flash * fade;
  return {
    height: 1 - (1 - clamp(t / RISE_MS)) ** 3,
    heat: flash * (1 - smooth((t - FLASH_MS) / (RISE_MS - FLASH_MS))),
    dot,
    rings: [
      { radius: radius * RING_RATIO, alpha: INNER_ALPHA * dot },
      { radius, alpha: OUTER_ALPHA * dot },
    ],
  };
}

/**
 * @param t Temps en ms depuis le début de la rotation.
 * @param angle Distance en radians.
 */
export function turn(t: number, angle: number) {
  if (angle === 0) return { part: 1, done: true };
  const duration = Math.max(MIN_TURN_MS, TURN_MS * Math.sqrt(Math.abs(angle)));
  return { part: smooth(t / duration), done: t >= duration };
}
