import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { NovedadDto } from '../../aplicacion/dto/novedad.dto.js';
import { Novedad } from '../../dominio/novedad.js';
import type { novedades } from './novedades.tablas.js';

type Fila = typeof novedades.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeNovedad = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...resto }: Fila): Novedad {
    const { constanciaDeVacaciones: _constancia, ...campos } = resto;
    return Novedad.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(novedad: Novedad): typeof novedades.$inferInsert {
    const { id, empresaId, ...datos } = novedad.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  /** Con el monto completo: quien la muestra decide si el usuario lo puede ver (`proyectarMontosDeNovedad`). */
  aDto({
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    documentoDeOrigenId,
    asistenteId,
    asistenciaDelDiaId,
    constanciaDeVacaciones,
    producido,
    unidadProducida,
    comunesAnuladas,
    mananaAgregadaId,
    esRecargoDeLaTarde,
    ...dto
  }: Fila): NovedadDto {
    return {
      ...dto,
      ...(producido && unidadProducida && { loProducido: { cantidad: producido, unidad: unidadProducida } }),
      jornadaDeCuadrillaId: dto.origen === 'cuadrilla' ? documentoDeOrigenId : null,
    };
  },
};
