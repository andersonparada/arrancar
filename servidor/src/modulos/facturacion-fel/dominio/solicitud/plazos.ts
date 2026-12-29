const MINUTO = 60_000;

/** Desde cuándo se puede reenviar algo que no se sabe si llegó. */
export function puedeReenviarseDesde(enviadaEn: Date | null, margenEnMinutos: number): Date {
  return new Date((enviadaEn?.getTime() ?? 0) + margenEnMinutos * MINUTO);
}
