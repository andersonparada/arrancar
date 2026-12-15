import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { RebajaDePresupuesto } from '../../dominio/rebaja-de-presupuesto.js';
import type { rebajasDePresupuesto } from './rebajas-de-presupuesto.tablas.js';

type Fila = typeof rebajasDePresupuesto.$inferSelect;

/** Entre las filas de `cultivos.rebajas_de_presupuesto` y la rebaja. */
export const mapeadorDeRebaja = {
  aRebaja(fila: Fila): RebajaDePresupuesto {
    return {
      renglonId: fila.renglonId,
      renglonNuevoId: fila.renglonNuevoId,
      datos: {
        rubroId: fila.rubroId,
        tipoDeLaborId: fila.tipoDeLaborId,
        articuloId: fila.articuloId,
        concepto: fila.concepto,
        mes: fila.mes,
        unidad: fila.unidad,
        costoUnitario: fila.costoUnitario,
      },
      cantidadRebajada: fila.cantidadRebajada,
      montoRebajadoCentavos: aCentavos(fila.montoRebajado),
    };
  },

  aFila(
    rebaja: RebajaDePresupuesto,
    division: { id: string; empresaId: string; localidadId: string },
  ): typeof rebajasDePresupuesto.$inferInsert {
    return {
      ...rebaja.datos,
      empresaId: division.empresaId,
      localidadId: division.localidadId,
      divisionId: division.id,
      renglonId: rebaja.renglonId,
      renglonNuevoId: rebaja.renglonNuevoId,
      cantidadRebajada: rebaja.cantidadRebajada,
      montoRebajado: deCentavos(rebaja.montoRebajadoCentavos),
    };
  },
};
