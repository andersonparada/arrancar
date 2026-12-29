const MINUTO = 60_000;

interface Espera {
  minutos: readonly number[];
  intentos: number;
  reintentarEnSegundos?: number | null;
  /** Entre 0 y 1; reparte los reintentos para que no salgan todos juntos. */
  azar?: number;
}

/** Cuándo volver a intentar: cada vez más tarde, nunca antes de lo que pida el certificador. */
export function proximoIntento(ahora: Date, espera: Espera): Date {
  const { minutos, intentos, reintentarEnSegundos, azar = Math.random() } = espera;
  const base = minutos[Math.min(Math.max(intentos, 1), minutos.length) - 1]! * MINUTO;
  const pedido = (reintentarEnSegundos ?? 0) * 1000;
  return new Date(ahora.getTime() + Math.max(base * (1 + azar * 0.2), pedido));
}

/** Desde cuándo se puede reenviar algo que no se sabe si llegó. */
export function puedeReenviarseDesde(enviadaEn: Date | null, margenEnMinutos: number): Date {
  return new Date((enviadaEn?.getTime() ?? 0) + margenEnMinutos * MINUTO);
}
