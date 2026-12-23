import type { DatosDeDescuento } from './datos-de-descuento.js';

/** El papel que pide cada clase; el anticipo y el embargo no lo llevan. */
function constanciaDe(clase: DatosDeDescuento['clase']): DatosDeDescuento['constancia'] {
  if (clase === 'anticipo' || clase === 'embargo_alimentos' || clase === 'embargo_comun') return null;
  const papeles = {
    deuda_con_el_patrono: 'documento_firmado',
    cuota_sindical: 'solicitud_del_sindicato',
    prestamo_de_tercero: 'autorizacion_del_trabajador',
    otro_voluntario: 'autorizacion_del_trabajador',
  } as const;
  return { tipo: papeles[clase], numero: 'P-1', fecha: null, archivoId: null };
}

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
  constancia: constanciaDe(clase),
  periodosMinimosDelPlan: clase === 'anticipo' ? 5 : null,
  enLaLiquidacion: clase === 'embargo_alimentos' || clase === 'embargo_comun' ? 'no_alcanza' : null,
  montoEnLaLiquidacionCentavos: null,
  alcanzaIndemnizacion: false,
});
