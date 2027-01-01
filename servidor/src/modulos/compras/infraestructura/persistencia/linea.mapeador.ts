import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LineaDeOrdenDto } from '../../aplicacion/dto/orden.dto.js';
import type { LineaDeOrden } from '../../dominio/linea-de-orden.js';
import type { lineasDeOrdenes } from './lineas.tablas.js';

type Fila = typeof lineasDeOrdenes.$inferSelect;

export const mapeadorDeLinea = {
  aFila(ordenId: string, linea: LineaDeOrden) {
    const { total, costo, combustible, ...resto } = linea;
    return {
      ...resto,
      ordenId,
      combustibleId: combustible?.combustibleId ?? null,
      galones: combustible?.galones ?? null,
      total: deCentavos(total),
      costo: deCentavos(costo),
    };
  },

  /** Sin lo recibido: lo agrega quien lo sabe. */
  aDto(fila: Fila, unidadNombre: string | null = null): Omit<LineaDeOrdenDto, 'recibida' | 'facturada' | 'pendiente'> {
    const {
      empresaId: _e,
      ordenId: _o,
      combustibleId,
      galones,
      creadoEn: _c,
      actualizadoEn: _a,
      creadoPor: _cp,
      actualizadoPor: _ap,
      ...resto
    } = fila;
    return { ...resto, unidadNombre, combustible: combustibleId && galones ? { combustibleId, galones } : null };
  },
};
