import type { DatosDeDescuento } from './datos-de-descuento.js';

/** Lo que cada clase lleva siempre en las pruebas: plan del anticipo, subtipo y constancia de la deuda (§37) y medida del embargo en el finiquito. */
export const propioDeLaClase = (
  clase: DatosDeDescuento['clase'],
): Pick<
  DatosDeDescuento,
  | 'subtipoDeDeuda'
  | 'constancia'
  | 'periodosMinimosDelPlan'
  | 'enLaLiquidacion'
  | 'montoEnLaLiquidacionCentavos'
  | 'alcanzaIndemnizacion'
> => ({
  subtipoDeDeuda: clase === 'deuda_con_el_patrono' ? 'prestamo' : null,
  constancia:
    clase === 'deuda_con_el_patrono'
      ? { tipo: 'documento_firmado', numero: 'P-1', fecha: null, archivoId: null }
      : null,
  periodosMinimosDelPlan: clase === 'anticipo' ? 5 : null,
  enLaLiquidacion: clase === 'embargo_alimentos' || clase === 'embargo_comun' ? 'no_alcanza' : null,
  montoEnLaLiquidacionCentavos: null,
  alcanzaIndemnizacion: false,
});
