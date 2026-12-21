/**
 * Hasta qué día se calcula lo que le corresponde a una persona de un período de aguinaldo o de Bono 14 para avisar de un pago
 * de más (`docs/modulos/diseno-planilla.md` §26.8, respuesta del 2026-12-21). El riesgo nace el día que sale el dinero, así
 * que con el período abierto se corta en la fecha del pago (Decreto 76-78, arts. 1, 2 y 4; Decreto 42-92, arts. 2 y 3).
 */
export interface CorteDeLoDebido {
  /** El último día que se cuenta para lo que corresponde. */
  fecha: string;
  /** `true` si el corte es la fecha del pago: el período sigue corriendo y lo que falta ganar aún no es de la persona. */
  abierto: boolean;
}

export interface DatosDelCorte {
  fechaDelPago: string;
  finDelPeriodo: string;
  /** Cuándo terminó la relación; `null` si sigue. */
  finDeLaRelacion: string | null;
  /** Si un pago del último mes del período se compara con el período completo (`planilla.prestaciones.tolerar_ultimo_mes_del_periodo`). */
  tolerarUltimoMes: boolean;
}

/** El primer día del mes calendario en que termina el período. */
const primeroDelUltimoMes = (finDelPeriodo: string): string => `${finDelPeriodo.slice(0, 8)}01`;

/**
 * La más temprana de tres fechas: la del pago, el fin del período y el fin de la relación. Si el pago cae en el último mes
 * del período y se tolera, se compara con el período completo (o hasta que terminó la relación): lo que falta ganar es menos
 * de un mes y el finiquito lo ajusta.
 */
export function corteDeLoDebido(datos: DatosDelCorte): CorteDeLoDebido {
  const { fechaDelPago, finDelPeriodo, finDeLaRelacion } = datos;
  const cierre = finDeLaRelacion !== null && finDeLaRelacion < finDelPeriodo ? finDeLaRelacion : finDelPeriodo;
  const enElUltimoMes = fechaDelPago >= primeroDelUltimoMes(finDelPeriodo);
  if (fechaDelPago >= cierre || (datos.tolerarUltimoMes && enElUltimoMes)) return { fecha: cierre, abierto: false };
  return { fecha: fechaDelPago, abierto: true };
}
