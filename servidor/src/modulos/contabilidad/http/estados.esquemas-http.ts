import { z } from 'zod';

const fecha = z.iso.date();
const ejercicio = z.coerce.number().int().min(2000).max(2200);

/** Balance general: la fecha de corte (el comparativo es la misma fecha del año anterior). */
export const esquemaFiltroDelBalanceGeneral = z.object({ corte: fecha });

/** Estado de resultados y flujo de efectivo: el rango (el comparativo es el mismo rango del año anterior). */
export const esquemaFiltroDeUnRango = z.object({ desde: fecha, hasta: fecha });

/** Estado de cambios en el patrimonio y Libro de Inventarios: el ejercicio. */
export const esquemaFiltroDeUnEjercicio = z.object({ ejercicio });

export type FiltroDelBalanceGeneralSolicitado = z.output<typeof esquemaFiltroDelBalanceGeneral>;
export type FiltroDeUnRangoSolicitado = z.output<typeof esquemaFiltroDeUnRango>;
export type FiltroDeUnEjercicioSolicitado = z.output<typeof esquemaFiltroDeUnEjercicio>;
