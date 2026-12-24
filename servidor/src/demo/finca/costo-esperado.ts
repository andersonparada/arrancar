/** El costo de una siembra sacado de las tablas, labor por labor como lo calcula Cultivos. Puro. */
import { costoDeLabor, type ParametrosDeJornal } from '../../modulos/cultivos/dominio/carga-laboral.js';
import { comprasDeLaFinca, renglonesDe, type CompraDeLaFinca } from './compras-de-la-finca.js';
import { BONIFICACION_DIARIA, FACTORES, LABORES_DE_TEMPORADA, TARIFA_DE_CULTIVOS, type Lote } from './datos.js';

const PARAMETROS: ParametrosDeJornal = {
  tarifaCentavos: TARIFA_DE_CULTIVOS,
  bonificacionCentavos: BONIFICACION_DIARIA,
  factorDePrestaciones: FACTORES.prestaciones,
  factorDeCuotasPatronales: FACTORES.patronales,
};

/** Todos los jornales de temporada son de gente afiliada. */
function deLasLabores(lote: Lote): number {
  return LABORES_DE_TEMPORADA.filter(([, suLote]) => suLote === lote).reduce((suma, [, , , jornales]) => {
    const costo = costoDeLabor(PARAMETROS, { medios: jornales * 2, mediosConIgss: jornales * 2 });
    return suma + costo.costoCentavos + costo.prestacionesCentavos + costo.cuotasPatronalesCentavos;
  }, 0);
}

function deLaCompra(compra: CompraDeLaFinca, lote: Lote): number {
  if (compra.clase === 'servicio') {
    return compra.reparto.filter(([suLote]) => suLote === lote).reduce((suma, [, monto]) => suma + monto, 0);
  }
  if (compra.lote !== lote) return 0;
  return renglonesDe(compra).reduce((suma, [, cantidad, precio]) => suma + cantidad * precio, 0);
}

export const costoDeSiembra = (lote: Lote): number =>
  comprasDeLaFinca().reduce((suma, compra) => suma + deLaCompra(compra, lote), deLasLabores(lote));
