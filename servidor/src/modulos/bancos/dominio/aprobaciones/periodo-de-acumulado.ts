/** Cómo se juntan los pagos al mismo beneficiario: por día, por semana ISO o sin juntarlos. */
export type AcumularPor = 'dia' | 'semana' | 'no';

/** Las fechas (`AAAA-MM-DD`, incluidas) entre las que se suman los pagos al mismo beneficiario. */
export interface PeriodoDeAcumulado {
  desde: string;
  hasta: string;
}

const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Suma días a una fecha `AAAA-MM-DD` sin depender de la zona horaria. */
function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * MILISEGUNDOS_POR_DIA).toISOString().slice(0, 10);
}

/**
 * El período de `fecha` según la variable: el mismo día, su semana ISO (de lunes a domingo) o ninguno (`null`: cada pago
 * se mira solo).
 */
export function periodoDeAcumulado(fecha: string, acumularPor: AcumularPor): PeriodoDeAcumulado | null {
  if (acumularPor === 'no') return null;
  if (acumularPor === 'dia') return { desde: fecha, hasta: fecha };
  const diaDeLaSemana = new Date(`${fecha}T00:00:00Z`).getUTCDay();
  const desdeElLunes = (diaDeLaSemana + 6) % 7;
  const lunes = sumarDias(fecha, -desdeElLunes);
  return { desde: lunes, hasta: sumarDias(lunes, 6) };
}
