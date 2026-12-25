/** Lo que se elige en los filtros de una lista o de un reporte: cuenta y rango de fechas. */
export interface FiltrosDeMovimientos {
  cuentaBancariaId: string | null;
  desde: string;
  hasta: string;
  /** Solo los movimientos de este concepto (el reporte lo ofrece; las listas de notas y transferencias no). */
  conceptoId: string | null;
}

/** Lo que se manda al servidor como filtro de cuenta y fechas; lo usan notas, transferencias y el reporte. */
export interface FiltroConsultado {
  cuentaBancariaId?: string;
  desde?: string;
  hasta?: string;
  conceptoId?: string;
  [clave: string]: string | undefined;
}

const dosDigitos = (numero: number): string => String(numero).padStart(2, '0');

const aTexto = (fecha: Date): string =>
  `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;

/**
 * Los filtros al abrir la lista: del primer día del mes actual a hoy, y la
 * cuenta de la ruta (`?cuenta=`) si llegó una. `hoy` se puede fijar en las
 * pruebas para no depender del reloj.
 */
export function filtrosPorOmision(
  cuentaBancariaId: string | null = null,
  hoy: Date = new Date(),
): FiltrosDeMovimientos {
  const primerDiaDelMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  return { cuentaBancariaId, desde: aTexto(primerDiaDelMes), hasta: aTexto(hoy), conceptoId: null };
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Los filtros con lo que llegó en la ruta: `?cuenta=` desde la ficha de la cuenta y `?desde=&hasta=` desde un reporte
 * que manda a ver sus movimientos; `desde` vacío es «desde siempre». Lo que no sea una fecha se ignora.
 */
export function filtrosDeLaRuta(query: Record<string, unknown>, hoy: Date = new Date()): FiltrosDeMovimientos {
  const { cuenta, desde, hasta } = query;
  const filtros = filtrosPorOmision(typeof cuenta === 'string' ? cuenta : null, hoy);
  if (typeof desde === 'string' && (desde === '' || FECHA.test(desde))) filtros.desde = desde;
  if (typeof hasta === 'string' && FECHA.test(hasta)) filtros.hasta = hasta;
  return filtros;
}

/** Lo que se manda al servidor: solo lo que se eligió filtra. */
export function filtroDeLaConsulta(filtros: FiltrosDeMovimientos): FiltroConsultado {
  return {
    cuentaBancariaId: filtros.cuentaBancariaId ?? undefined,
    desde: filtros.desde || undefined,
    hasta: filtros.hasta || undefined,
    conceptoId: filtros.conceptoId ?? undefined,
  };
}
