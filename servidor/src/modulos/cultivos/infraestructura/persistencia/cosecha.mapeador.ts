import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Cosecha } from '../../dominio/cosecha.js';
import type { RenglonDeCosechaDatos } from '../../dominio/datos-de-cosecha.js';
import type { cosechas } from './cosechas.tablas.js';
import type { renglonesDeCosecha } from './renglones-de-cosecha.tablas.js';

type FilaDeCosecha = typeof cosechas.$inferSelect;
type FilaDeRenglon = typeof renglonesDeCosecha.$inferSelect;

function renglonAEntidad(fila: FilaDeRenglon): RenglonDeCosechaDatos {
  const { articuloId, papel, precioDeReferencia, costosDeVentaEstimados, cuentaEnProduccion, loteId, cantidad } = fila;
  const { calidad, movimientoId, metodoDeMedicion, volumenM3, densidadTM3, mermaNormalPct } = fila;
  const { cantidadBruta, humedadPct, boletaDeBascula } = fila;
  return {
    ...{ articuloId, papel, precioDeReferencia, costosDeVentaEstimados, cuentaEnProduccion, loteId, cantidad },
    ...{ calidad, movimientoId, metodoDeMedicion, volumenM3, densidadTM3, mermaNormalPct },
    ...{ cantidadBruta, humedadPct, boletaDeBascula },
    costoUnitarioProvisional: fila.costoUnitarioProvisional,
    costoCentavos: aCentavos(fila.costo),
  };
}

/** Traduce entre las filas de la cosecha y de sus renglones, y la entidad. */
export const mapeadorDeCosecha = {
  aEntidad(fila: FilaDeCosecha, renglones: readonly FilaDeRenglon[]): Cosecha {
    const { anio, numero, cicloId, localidadId, fecha, bodegaId, valuacion, avisoDeCarencia, observaciones } = fila;
    const { cuentaDeOtrosIngresosId, recibidaTrasCierre, parcelaId } = fila;
    return Cosecha.reconstruir({
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      ...{ anio, numero, cicloId, localidadId, fecha, bodegaId, valuacion, avisoDeCarencia, observaciones },
      cuentaDeOtrosIngresosId,
      recibidaTrasCierre,
      parcelaId,
      documentoDeInventarioId: fila.documentoDeInventarioId,
      costoTotalCentavos: aCentavos(fila.costoTotal),
      renglones: renglones.map(renglonAEntidad),
      estado: fila.estado,
      anulacion:
        fila.estado === 'anulada' && fila.fechaDeAnulacion && fila.motivoDeAnulacion
          ? { fecha: fila.fechaDeAnulacion, motivo: fila.motivoDeAnulacion }
          : null,
    });
  },

  aFila(cosecha: Cosecha): typeof cosechas.$inferInsert {
    const p = cosecha.instantanea();
    const { anio, numero, cicloId, localidadId, fecha, bodegaId, valuacion, avisoDeCarencia, observaciones } = p;
    const { cuentaDeOtrosIngresosId, recibidaTrasCierre, parcelaId } = p;
    return {
      id: p.id.valor,
      empresaId: p.empresaId.valor,
      ...{ anio, numero, cicloId, localidadId, fecha, bodegaId, valuacion, avisoDeCarencia, observaciones },
      cuentaDeOtrosIngresosId,
      recibidaTrasCierre,
      parcelaId,
      documentoDeInventarioId: p.documentoDeInventarioId,
      costoTotal: deCentavos(p.costoTotalCentavos),
      estado: p.estado,
    };
  },

  renglonesAFilas(cosecha: Cosecha): Array<typeof renglonesDeCosecha.$inferInsert> {
    const { id, empresaId, localidadId, bodegaId, renglones } = cosecha.instantanea();
    return renglones.map(({ costoCentavos, ...renglon }) => ({
      ...renglon,
      empresaId: empresaId.valor,
      cosechaId: id.valor,
      localidadId,
      bodegaId,
      costo: deCentavos(costoCentavos),
    }));
  },
};
