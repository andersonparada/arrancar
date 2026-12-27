import { esEmbargo, type DatosDeDescuento } from './datos-de-descuento.js';
import {
  DescuentoEnLaLiquidacionRequerido,
  DescuentoEnLaLiquidacionSoloDeEmbargos,
  DescuentoIndemnizacionSoloDeAlimentos,
  DescuentoLoQueFaltaDelMesSinTopePorMes,
  DescuentoMontoEnLaLiquidacionInvalido,
  DescuentoPorcentajeDeLaOrdenSinPorcentaje,
} from './errores-de-descuento-en-la-liquidacion.js';

/** Lo de un descuento que une lo que pide la orden con su medida en el finiquito. */
export type DatosDeLaMedida = Pick<
  DatosDeDescuento,
  'clase' | 'forma' | 'montoTotalCentavos' | 'enLaLiquidacion' | 'montoEnLaLiquidacionCentavos' | 'alcanzaIndemnizacion'
>;

/** El monto de la orden en el finiquito: solo con `monto_ordenado`, mayor que cero y sin pasar del total de la orden. */
function validarMonto(datos: DatosDeLaMedida): void {
  const monto = datos.montoEnLaLiquidacionCentavos;
  if (datos.enLaLiquidacion !== 'monto_ordenado') {
    if (monto !== null) {
      throw new DescuentoMontoEnLaLiquidacionInvalido('El monto en el finiquito solo va con «Monto ordenado».');
    }
    return;
  }
  if (monto === null || monto <= 0) {
    throw new DescuentoMontoEnLaLiquidacionInvalido('Escriba el monto que la orden manda retener, mayor que cero.');
  }
  if (datos.montoTotalCentavos !== null && monto > datos.montoTotalCentavos) {
    throw new DescuentoMontoEnLaLiquidacionInvalido(
      'El monto en el finiquito no puede pasar del monto total de la orden.',
    );
  }
}

/** La medida: obligatoria en los embargos y ausente en las demás clases. */
function validarMedida(datos: DatosDeLaMedida): void {
  if (datos.enLaLiquidacion === 'lo_que_falta_del_mes' && datos.forma !== 'monto_mensual') {
    throw new DescuentoLoQueFaltaDelMesSinTopePorMes();
  }
  if (esEmbargo(datos.clase) && datos.enLaLiquidacion === null) throw new DescuentoEnLaLiquidacionRequerido();
  if (!esEmbargo(datos.clase) && datos.enLaLiquidacion !== null) throw new DescuentoEnLaLiquidacionSoloDeEmbargos();
}

/**
 * Lo que la orden manda retener del finiquito (PL-8f): la medida es obligatoria en los embargos y no existe en los demás;
 * el monto solo va con «monto ordenado»; «porcentaje de la orden» exige una orden en porcentaje y «lo que falta del mes», una
 * con tope por mes; y solo una orden de
 * alimentos que alcanza la liquidación alcanza la indemnización.
 * @throws DatoInvalido de la familia `DescuentoEnLaLiquidacion*`.
 */
export function validarEnLaLiquidacion(datos: DatosDeLaMedida): void {
  validarMedida(datos);
  validarMonto(datos);
  if (datos.enLaLiquidacion === 'porcentaje_de_la_orden' && datos.forma !== 'porcentaje') {
    throw new DescuentoPorcentajeDeLaOrdenSinPorcentaje();
  }
  const alcanzaAlimentos = datos.clase === 'embargo_alimentos' && datos.enLaLiquidacion !== 'no_alcanza';
  if (datos.alcanzaIndemnizacion && !alcanzaAlimentos) throw new DescuentoIndemnizacionSoloDeAlimentos();
}
