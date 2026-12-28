import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { PlanillaDto } from '../../aplicacion/dto/planilla.dto.js';
import { Planilla } from '../../dominio/planilla.js';
import type { planillas } from './planillas.tablas.js';

type Fila = typeof planillas.$inferSelect;

const enIso = (fecha: Date | null) => fecha?.toISOString() ?? null;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDePlanilla = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...guardado }: Fila): Planilla {
    const { embargosConsiderados, asuetosDeEmpresaDesde, asuetosDeEmpresaMovidosEn, ...campos } = guardado;
    return Planilla.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(planilla: Planilla): typeof planillas.$inferInsert {
    const { id, empresaId, ...datos } = planilla.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  /** Con los totales completos: quien los muestra decide si el usuario los puede ver (`proyectarMontosDePlanilla`). */
  aDto(fila: Fila, totalReintegros = '0.00'): PlanillaDto {
    const {
      empresaId,
      calculadaPor,
      anuladaPor,
      creadoEn,
      actualizadoEn,
      creadoPor,
      actualizadoPor,
      embargosConsiderados,
      asuetosDeEmpresaDesde,
      asuetosDeEmpresaMovidosEn,
      ...resto
    } = fila;
    return {
      ...resto,
      totalReintegros,
      calculadaEn: enIso(fila.calculadaEn),
      aprobadaEn: enIso(fila.aprobadaEn),
      anuladaEn: enIso(fila.anuladaEn),
    };
  },
};
