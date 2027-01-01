import { aFechaIso, periodoPorOmision, type Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';
import type { FiltrosDeReporte } from '../../servicios/reportes.api';

/** Los filtros van en la dirección: al volver de un lote o pasar a otro reporte se conservan. */
export function filtrosDe(consulta: Record<string, unknown>, hoy: Date): { periodo: Periodo; recetaId: string } {
  const texto = (valor: unknown) => (typeof valor === 'string' ? valor : '');
  const propio = periodoPorOmision(hoy);
  const periodo = { desde: texto(consulta.desde) || propio.desde, hasta: texto(consulta.hasta) || propio.hasta };
  return { periodo, recetaId: texto(consulta.recetaId) };
}

/** Sin los vacíos: la receta solo viaja si se eligió una. */
export const consultaDe = ({ desde, hasta }: Periodo, recetaId: string): FiltrosDeReporte => ({
  ...{ desde, hasta },
  ...(recetaId && { recetaId }),
});

/** El año del lote, hasta hoy si es el de ahora: para compararlo con los demás de su receta. */
export function periodoDelLote(fecha: string, hoy: Date): Periodo {
  const anio = fecha.slice(0, 4);
  const fin = `${anio}-12-31`;
  const ahora = aFechaIso(hoy);
  return { desde: `${anio}-01-01`, hasta: ahora < fin ? ahora : fin };
}
