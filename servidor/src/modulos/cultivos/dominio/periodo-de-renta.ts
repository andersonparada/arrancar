/** Un rango de meses, de su primer día (`AAAA-MM-01`), con ambos extremos incluidos. */
export interface PeriodoDeRenta {
  desde: string;
  hasta: string;
}

const MESES_POR_PERIODICIDAD: Record<string, number> = {
  mensual: 1,
  bimestral: 2,
  trimestral: 3,
  semestral: 6,
  anual: 12,
};

const SIN_LIMITE = '9999-12-01';

/** Con `por_cosecha` no hay tope por período: cuántas cosechas caben en el contrato no lo dice el calendario. */
export function periodicidadConTope(periodicidad: string | null): boolean {
  return periodicidad !== 'por_cosecha';
}

function numeroDeMes(fecha: string): number {
  return Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7)) - 1;
}

function mesDesdeNumero(numero: number): string {
  return `${String(Math.floor(numero / 12)).padStart(4, '0')}-${String((numero % 12) + 1).padStart(2, '0')}-01`;
}

/**
 * El período de la periodicidad del contrato al que pertenece el mes: se cuenta desde el mes de inicio del contrato en
 * bloques de 1, 2, 3, 6 o 12 meses. `unica` o sin periodicidad: todo el contrato es un solo período. `por_cosecha` no tiene tope (`periodicidadConTope`).
 */
export function periodoDeRenta(
  contrato: { periodicidad: string | null; fechaDeInicio: string },
  mes: string,
): PeriodoDeRenta {
  const meses = MESES_POR_PERIODICIDAD[contrato.periodicidad ?? ''];
  const inicio = numeroDeMes(contrato.fechaDeInicio);
  if (meses === undefined) return { desde: mesDesdeNumero(inicio), hasta: SIN_LIMITE };
  const desde = inicio + Math.floor((numeroDeMes(mes) - inicio) / meses) * meses;
  return { desde: mesDesdeNumero(desde), hasta: mesDesdeNumero(desde + meses - 1) };
}
