/** El abono va por omisión a lo más viejo, mientras el cajero no haya cambiado el reparto a mano. Sin Vue. */

const mismo = (uno: Record<string, string>, otro: Record<string, string>): boolean =>
  Object.keys(uno).length === Object.keys(otro).length &&
  Object.entries(uno).every(([id, monto]) => otro[id] === monto);

/** El reparto que se pone solo; `null` si lo que hay lo decidió el cajero y no se toca. */
export function repartoAutomatico(
  actual: Record<string, string>,
  anterior: Record<string, string>,
  nuevo: Record<string, string>,
): Record<string, string> | null {
  return mismo(actual, anterior) ? nuevo : null;
}
