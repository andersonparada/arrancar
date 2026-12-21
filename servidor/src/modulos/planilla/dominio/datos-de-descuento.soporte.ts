import type { DatosDeDescuento } from './datos-de-descuento.js';

/** Lo que cada clase lleva siempre en las pruebas: el plan del anticipo y el subtipo con la constancia de la deuda (§37). */
export const propioDeLaClase = (
  clase: DatosDeDescuento['clase'],
): Pick<DatosDeDescuento, 'subtipoDeDeuda' | 'constancia' | 'periodosMinimosDelPlan'> => ({
  subtipoDeDeuda: clase === 'deuda_con_el_patrono' ? 'prestamo' : null,
  constancia:
    clase === 'deuda_con_el_patrono'
      ? { tipo: 'documento_firmado', numero: 'P-1', fecha: null, archivoId: null }
      : null,
  periodosMinimosDelPlan: clase === 'anticipo' ? 5 : null,
});
