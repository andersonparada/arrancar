import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { CargoDeDepreciacion, type CargoId } from '../../dominio/cargo-de-depreciacion.js';
import type { cargosPorDepreciacion } from './cargos-por-depreciacion.tablas.js';

type FilaDeCargo = typeof cargosPorDepreciacion.$inferSelect;

/** Entre la fila de `cultivos.cargos_por_depreciacion` y la entidad. Marcas de tiempo y autoría no llegan al dominio. */
export const mapeadorDeCargo = {
  aEntidad(fila: FilaDeCargo): CargoDeDepreciacion {
    return CargoDeDepreciacion.reconstruir({
      id: Identificador.desde<'CargoDeDepreciacion'>(fila.id) as CargoId,
      empresaId: Identificador.desde<'Empresa'>(fila.empresaId),
      activoFijoId: fila.activoFijoId,
      mes: fila.mes,
      fecha: fila.fecha,
      localidadId: fila.localidadId,
      cicloId: fila.cicloId,
      rubroId: fila.rubroId,
      montoCentavos: aCentavos(fila.monto),
      forma: fila.forma,
      estado: fila.estado,
      anulacion:
        fila.estado === 'anulado' && fila.fechaDeAnulacion && fila.motivoDeAnulacion
          ? { fecha: fila.fechaDeAnulacion, motivo: fila.motivoDeAnulacion }
          : null,
    });
  },

  aFila(cargo: CargoDeDepreciacion): typeof cargosPorDepreciacion.$inferInsert {
    const p = cargo.instantanea();
    return {
      id: p.id.valor,
      empresaId: p.empresaId.valor,
      activoFijoId: p.activoFijoId,
      mes: p.mes,
      fecha: p.fecha,
      localidadId: p.localidadId,
      cicloId: p.cicloId,
      rubroId: p.rubroId,
      monto: deCentavos(p.montoCentavos),
      forma: p.forma,
    };
  },
};
