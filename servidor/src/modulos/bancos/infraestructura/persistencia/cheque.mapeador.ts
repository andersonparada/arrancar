import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { accionesDeCheque } from '../../aplicacion/acciones-de-cheque.js';
import type { ChequeDto } from '../../aplicacion/dto/cheque.dto.js';
import type { LigasDeUnMovimiento } from '../../aplicacion/puertos/ligas-de-movimientos.js';
import { avisoDeAnulacion, Cheque } from '../../dominio/cheque.js';
import type { cheques } from './cheques.tablas.js';
import { hechosDeLaFila } from './hechos-de-movimiento.js';

type Fila = typeof cheques.$inferSelect;
type HechosDelMovimiento = Parameters<typeof hechosDeLaFila>[0];

/** Los hechos del movimiento del cheque, si tiene uno (la consulta lo trae con `leftJoin`), con lo que le impiden. */
export function hechosDelMovimientoDelCheque(
  movimientoId: string | null,
  hechos: HechosDelMovimiento,
  ligadas?: LigasDeUnMovimiento,
) {
  return movimientoId ? { ...hechosDeLaFila(hechos), impedidos: ligadas?.impide } : null;
}

/** Lo que depende de su movimiento: la parte de apertura, el origen, las ligas y lo que se puede hacer. */
function loDelMovimiento(
  { movimientoId, estado }: Pick<Fila, 'movimientoId' | 'estado'>,
  datos: { hechosDelMovimiento: HechosDelMovimiento; ligadas?: LigasDeUnMovimiento; impreso: boolean },
) {
  const movimiento = hechosDelMovimientoDelCheque(movimientoId, datos.hechosDelMovimiento, datos.ligadas);
  return {
    parteDeApertura: movimiento?.parteDeApertura ?? null,
    moduloDeOrigen: movimiento ? (datos.hechosDelMovimiento?.moduloDeOrigen ?? null) : null,
    ligas: datos.ligadas?.ligas ?? [],
    ...accionesDeCheque(estado, movimiento, datos.impreso),
  };
}

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeCheque = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Cheque {
    return Cheque.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(cheque: Cheque): typeof cheques.$inferInsert {
    const { id, empresaId, ...datos } = cheque.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({
    empresaId: _empresaId,
    creadoEn: _creadoEn,
    actualizadoEn: _actualizadoEn,
    creadoPor: _creadoPor,
    actualizadoPor: _actualizadoPor,
    hechosDelMovimiento,
    ligadas,
    anuladoEn,
    impresoEn,
    ...dto
  }: Fila & {
    hechosDelMovimiento: HechosDelMovimiento;
    ligadas?: LigasDeUnMovimiento;
    paraAbonoEnCuenta: boolean;
  }): ChequeDto {
    return {
      ...dto,
      anuladoEn: anuladoEn ? anuladoEn.toISOString() : null,
      impresoEn: impresoEn ? impresoEn.toISOString() : null,
      aviso: avisoDeAnulacion(dto.causaDeAnulacion, dto.numero),
      ...loDelMovimiento(dto, { hechosDelMovimiento, ligadas, impreso: impresoEn !== null }),
    };
  },
};
