import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { LineaDePartida } from '../../dominio/linea-de-partida.js';
import { Partida, type PartidaId, type PropiedadesDePartida } from '../../dominio/partida.js';
import type { lineasDePartida } from './lineas-de-partida.tablas.js';
import type { partidas } from './partidas.tablas.js';

type FilaDePartida = typeof partidas.$inferSelect;
type FilaDeLinea = typeof lineasDePartida.$inferSelect;

/** La línea de la tabla como la entiende el dominio (el dinero en centavos enteros). */
export function aLineaDeDominio(fila: FilaDeLinea): LineaDePartida {
  return {
    numero: fila.numero,
    cuentaId: fila.cuentaId,
    debe: aCentavos(fila.debe),
    haber: aCentavos(fila.haber),
    descripcion: fila.descripcion,
    terceroId: fila.terceroId,
    localidadId: fila.localidadId,
    departamentoId: fila.departamentoId,
    cuentaBancariaId: fila.cuentaBancariaId,
    activoId: fila.activoId,
    documentoId: fila.documentoId,
    permisoDeLectura: fila.permisoDeLectura,
    referenciaReservada: fila.referenciaReservada,
    rol: fila.rol,
    llave: fila.llave,
  };
}

/** Traduce entre la fila de la tabla y la entidad. */
export const mapeadorDePartida = {
  aEntidad(fila: FilaDePartida, lineas: FilaDeLinea[]): Partida {
    const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...datos } = fila;
    return Partida.reconstruir({
      ...datos,
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      reversaDeId: fila.reversaDeId ? (Identificador.desde(fila.reversaDeId) as PartidaId) : null,
      total: aCentavos(fila.total),
      lineas: lineas.toSorted((a, b) => a.numero - b.numero).map(aLineaDeDominio),
    });
  },

  aFila(partida: Partida): typeof partidas.$inferInsert {
    const { id, empresaId, reversaDeId, total, lineas: _lineas, ...datos } = partida.instantanea();
    return {
      ...datos,
      id: id.valor,
      empresaId: empresaId.valor,
      reversaDeId: reversaDeId?.valor ?? null,
      total: deCentavos(total),
    };
  },

  aFilasDeLineas(partida: Partida): (typeof lineasDePartida.$inferInsert)[] {
    const { id, empresaId, lineas } = partida.instantanea();
    return lineas.map((linea) => ({
      ...linea,
      debe: deCentavos(linea.debe),
      haber: deCentavos(linea.haber),
      partidaId: id.valor,
      empresaId: empresaId.valor,
    }));
  },
};

export type { PropiedadesDePartida };
