import type { DatosDeInsumoRegistrados } from '../../servicios/datos-de-insumos.api';
import type { ExistenciaParaAplicar } from '../../servicios/referencias-de-aplicacion.api';
import type { FactoresDeSuperficie } from '../superficie/edicion-de-superficie';
import { dosisPorManzana, numeroDeCantidad, recomendadaPorManzana } from './calculos-de-aplicacion';
import { claveDeExistencia, type InsumoEnEdicion } from './edicion-de-aplicacion';

/** Lo que se le muestra al operador de un insumo mientras escribe la cantidad. */
export interface VistaDeInsumo {
  unidad: string;
  hay: string | null;
  /** Se escribió más de lo que hay en la bodega: el servidor lo rechazaría. */
  masDeLoQueHay: boolean;
  dosisPorManzana: number | null;
  recomendadaPorManzana: number | null;
  /** La dosis escrita pasa de la recomendada de la ficha del insumo (solo para avisar, no impide guardar). */
  mayorQueLaRecomendada: boolean;
  diasDeCarencia: number | null;
}

/** Lo que se necesita de afuera para calcular la vista de cada insumo. */
export interface EntornoDeInsumos {
  existencias: ExistenciaParaAplicar[];
  fichas: Map<string, DatosDeInsumoRegistrados>;
  areaM2: number | null;
  factores: FactoresDeSuperficie;
}

/** Las banderas de aviso de la cantidad escrita: pasa de lo que hay y pasa de lo recomendado. */
function avisosDeCantidad(
  cantidad: string,
  hay: string,
  dosis: { escrita: number | null; recomendada: number | null },
) {
  const escrita = numeroDeCantidad(cantidad);
  const { escrita: porManzana, recomendada } = dosis;
  return {
    masDeLoQueHay: escrita !== null && escrita > Number(hay),
    mayorQueLaRecomendada: porManzana !== null && recomendada !== null && porManzana > recomendada,
  };
}

/** La vista de un insumo: lo que hay en la bodega, la dosis por manzana y la carencia de su ficha. */
export function vistaDeInsumo(insumo: InsumoEnEdicion, entorno: EntornoDeInsumos): VistaDeInsumo | null {
  const existencia = entorno.existencias.find((fila) => claveDeExistencia(fila) === insumo.existencia);
  if (!existencia) return null;
  const ficha = entorno.fichas.get(existencia.articuloId);
  const dosis = dosisPorManzana(insumo.cantidad, entorno.areaM2, entorno.factores);
  const recomendada = recomendadaPorManzana(ficha?.dosisPorHectarea ?? null, entorno.factores);
  return {
    unidad: existencia.unidadBaseNombre,
    hay: existencia.cantidad,
    dosisPorManzana: dosis,
    recomendadaPorManzana: recomendada,
    diasDeCarencia: ficha?.diasDeCarencia ?? null,
    ...avisosDeCantidad(insumo.cantidad, existencia.cantidad, { escrita: dosis, recomendada }),
  };
}
