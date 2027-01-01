import type { CorreccionDePesoDelReporte } from '../../../core/contratos/produccion-correcciones.contratos.js';
import { deCentavosEnteros } from '../../dominio/decimales.js';
import { columnaSensible, filaDe, filaDeTotales, type FilaDeReporte } from './reporte.js';

export const COLUMNA_DEL_EFECTO_EN_COSTO = columnaSensible('efectoEnCosto', 'Efecto en costo', 'dinero');

const GRUPOS = { correccion: 'Correcciones de peso', lote_anulado: 'Lotes de producción anulados' } as const;

const boletaDe = (tieneBoleta: boolean | null): string => {
  if (tieneBoleta === null) return '';
  return tieneBoleta ? 'Sí' : 'Sin boleta';
};

/** El cambio de peso es un texto («45 → 40»): va junto al nombre; la columna de cantidad solo admite un número. */
const articuloYCantidad = ({ tipo, articulo, cantidad }: CorreccionDePesoDelReporte): Record<string, string> =>
  tipo === 'correccion' ? { articulo: `${articulo} (${cantidad})` } : { articulo, cantidad };

const filaDeLaCorreccion = (c: CorreccionDePesoDelReporte): FilaDeReporte =>
  filaDe(
    {
      ...{ ajuste: c.numero, fecha: c.fecha, estado: `Lote n.º ${c.lote}${c.anulada ? ' (corrección anulada)' : ''}` },
      ...articuloYCantidad(c),
      ...{ soporte: boletaDe(c.tieneBoleta), autorizo: c.quien },
      ...(c.efectoCentavos === null ? {} : { efectoEnCosto: deCentavosEnteros(BigInt(c.efectoCentavos)) }),
    },
    GRUPOS[c.tipo],
  );

/** Aparte de los faltantes y sobrantes, sin sumarse con ellos (D2 §14). */
export function filasDeCorrecciones(correcciones: readonly CorreccionDePesoDelReporte[]): FilaDeReporte[] {
  return (['correccion', 'lote_anulado'] as const).flatMap((tipo) => {
    const delTipo = correcciones.filter((c) => c.tipo === tipo);
    if (!delTipo.length) return [];
    const grupo = GRUPOS[tipo];
    return [
      ...delTipo.map(filaDeLaCorreccion),
      filaDeTotales({ articulo: `${grupo}: ${delTipo.length} ${delTipo.length === 1 ? 'línea' : 'líneas'}` }, grupo),
    ];
  });
}
