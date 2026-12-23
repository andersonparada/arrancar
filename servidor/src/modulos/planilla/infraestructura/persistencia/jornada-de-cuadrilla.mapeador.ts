import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { JornadaDeCuadrilla } from '../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import type { jornadasDeCuadrilla } from './jornadas-de-cuadrilla.tablas.js';

type Fila = typeof jornadasDeCuadrilla.$inferSelect;

const aFecha = (texto: string | null) => (texto === null ? null : new Date(texto));

export const mapeadorDeJornada = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila) {
    return JornadaDeCuadrilla.reconstruir({
      ...campos,
      repartidaEn: campos.repartidaEn?.toISOString() ?? null,
      anuladaEn: campos.anuladaEn?.toISOString() ?? null,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(jornada: JornadaDeCuadrilla): typeof jornadasDeCuadrilla.$inferInsert {
    const { id, empresaId, repartidaEn, anuladaEn, ...datos } = jornada.instantanea();
    return {
      ...datos,
      repartidaEn: aFecha(repartidaEn),
      anuladaEn: aFecha(anuladaEn),
      id: id.valor,
      empresaId: empresaId.valor,
    };
  },

  /** Solo lo que la base deja cambiar; lo demás de una jornada se corrige con otra. */
  aCambios(jornada: JornadaDeCuadrilla) {
    const datos = jornada.instantanea();
    return {
      estado: datos.estado,
      anuladaEn: aFecha(datos.anuladaEn),
      anuladaPor: datos.anuladaPor,
      motivoDeAnulacion: datos.motivoDeAnulacion,
      repartidaEn: aFecha(datos.repartidaEn),
      repartidaPor: datos.repartidaPor,
      tarifaDiaria: datos.tarifaDiaria,
      tarifaPorUnidad: datos.tarifaPorUnidad,
      observaciones: datos.observaciones,
    };
  },
};
