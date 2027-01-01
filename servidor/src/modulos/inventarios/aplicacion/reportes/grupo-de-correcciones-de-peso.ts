import type { CorreccionDePesoDelReporte } from '../../../core/contratos/produccion-correcciones.contratos.js';
import { deCentavosEnteros } from '../../dominio/decimales.js';
import { columnaSensible, filaDe, filaDeTotales, type FilaDeReporte } from './reporte.js';

export const COLUMNA_DEL_EFECTO_EN_COSTO = columnaSensible('efectoEnCosto', 'Efecto en costo', 'dinero');

const GRUPOS = { correccion: 'Correcciones de peso', lote_anulado: 'Lotes de producción anulados' } as const;

const boletaDe = (tieneBoleta: boolean | null): string => {
  if (tieneBoleta === null) return '';
  return tieneBoleta ? 'Sí' : 'Sin boleta';
};

const filaDeLaCorreccion = (c: CorreccionDePesoDelReporte): FilaDeReporte =>
  filaDe(
    {
      ...{ ajuste: c.numero, fecha: c.fecha, estado: `Lote n.º ${c.lote}${c.anulada ? ' (corrección anulada)' : ''}` },
      ...{ articulo: c.articulo, cantidad: c.cantidad, soporte: boletaDe(c.tieneBoleta), autorizo: c.quien },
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
      filaDeTotales({ articulo: `${grupo}: ${delTipo.length} líneas` }, grupo),
    ];
  });
}
