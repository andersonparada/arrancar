import type { ClaseDeCostoElegible, ContrapartidaDeCosto } from '../../servicios/costos.api';

export const OPCIONES_DE_PROCEDENCIA: Record<ContrapartidaDeCosto, string> = {
  importacion: 'Importación',
  planilla_de_obra: 'Planilla de obra',
  compra_sin_factura: 'Compra o servicio sin factura',
  aporte: 'Aporte del dueño o de un socio',
  donacion_recibida: 'Donación recibida',
  desmantelamiento: 'Desmantelamiento',
  otra: 'Otra (la revisa el contador)',
};

/** Lo que conviene saber de cada procedencia (D-5, decisión 1); sin nombres de cuentas. */
export const AYUDA_DE_PROCEDENCIA: Record<ContrapartidaDeCosto, string> = {
  importacion:
    'No incluya el IVA si le da crédito fiscal. El flete, el agente de aduana y lo demás que tenga factura entra por ' +
    'el Libro de compras, no aquí.',
  planilla_de_obra:
    'Sueldos de quienes trabajaron en la obra, con su cuota patronal y prestaciones, que ya registró en su planilla. ' +
    'No incluya gastos de administración. Si son de un año anterior, avise a su contador.',
  compra_sin_factura: 'Si el vendedor no factura, consulte a su contador si corresponde una factura especial.',
  aporte: 'Lo que aportó el dueño o un socio.',
  donacion_recibida: 'Lo que donó un tercero. Lo que da un socio es un aporte.',
  desmantelamiento: 'El costo estimado de retirar el bien.',
  otra: 'La revisa su contador.',
};

const SEGUN_LA_CLASE: Partial<Record<ClaseDeCostoElegible, ContrapartidaDeCosto>> = {
  importacion: 'importacion',
  construccion: 'planilla_de_obra',
  desmantelamiento: 'desmantelamiento',
};

/** Sin factura o estimado: se propone dejarlo fuera del libro fiscal, con su motivo. */
const MOTIVO_FUERA_DEL_LIBRO: Partial<Record<ContrapartidaDeCosto, string>> = {
  compra_sin_factura: 'Sin factura',
  desmantelamiento: 'Es una estimación',
};

/** La parte de un costo manual que depende de su procedencia. */
export interface CostoConProcedencia {
  claseDeCosto: ClaseDeCostoElegible;
  contrapartida: ContrapartidaDeCosto | null;
  aplicaAlLibroFiscal: boolean;
  motivoFueraDelLibroFiscal: string;
}

/** La procedencia que se propone por la clase de costo; en las demás clases hay que elegir. */
export const procedenciaDeLaClase = (clase: ClaseDeCostoElegible): ContrapartidaDeCosto | null =>
  SEGUN_LA_CLASE[clase] ?? null;

const esMotivoPropuesto = (motivo: string): boolean => Object.values(MOTIVO_FUERA_DEL_LIBRO).includes(motivo);

/** El libro fiscal sigue a la procedencia mientras el usuario no lo haya cambiado a su manera. */
function libroFiscalPropuesto(costo: CostoConProcedencia, procedencia: ContrapartidaDeCosto | null) {
  const sinTocar = costo.aplicaAlLibroFiscal
    ? !costo.motivoFueraDelLibroFiscal
    : esMotivoPropuesto(costo.motivoFueraDelLibroFiscal);
  if (!sinTocar) return {};
  const motivo = procedencia ? (MOTIVO_FUERA_DEL_LIBRO[procedencia] ?? '') : '';
  return { aplicaAlLibroFiscal: !motivo, motivoFueraDelLibroFiscal: motivo };
}

/** El costo con su nueva procedencia y lo que se propone del libro fiscal. */
export const conProcedencia = <T extends CostoConProcedencia>(
  costo: T,
  contrapartida: ContrapartidaDeCosto | null,
): T => ({ ...costo, ...libroFiscalPropuesto(costo, contrapartida), contrapartida });

/**
 * El costo con su nueva clase. Si `propone`, la procedencia sigue a la clase mientras sea la que se había propuesto
 * (o ninguna); la que el usuario eligió a mano se respeta.
 */
export function conClaseDeCosto<T extends CostoConProcedencia>(
  costo: T,
  claseDeCosto: ClaseDeCostoElegible,
  propone: boolean,
): T {
  const nuevo = { ...costo, claseDeCosto };
  const sinElegir = costo.contrapartida === procedenciaDeLaClase(costo.claseDeCosto) || !costo.contrapartida;
  if (!propone || !sinElegir) return nuevo;
  return conProcedencia(nuevo, procedenciaDeLaClase(claseDeCosto));
}
