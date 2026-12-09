import type { CausaDeDescarte, NaturalezaDeDeuda } from './servicios/tipos-de-cheques-anulados';

/**
 * Los textos de la bandeja «Cheques de apertura anulados», juntos para cotejarlos (diseño CP-AP §11 y §19).
 * Un texto con `pendienteDeCotejo` cita una ley o una norma que el contador aún debe cotejar literalmente.
 */
export interface TextoLegal {
  texto: string;
  pendienteDeCotejo: boolean;
  /** Qué hay que cotejar; solo cuando `pendienteDeCotejo`. */
  cita?: string;
}

export const VENTANAS_DE_CHEQUES_ANULADOS = {
  titulo: 'Cheques de apertura anulados',
  descripcion:
    'Cheques que estaban en circulación al empezar y que luego se anularon en Bancos. Decida si la deuda con el beneficiario sigue en pie o no.',
} as const;

export const NATURALEZAS: Record<NaturalezaDeDeuda, string> = {
  proveedor: 'Proveedor',
  acreedor_vario: 'Acreedor vario',
  remuneracion: 'Remuneración (empleado)',
  socio: 'Socio',
};

export const CAUSAS: Record<CausaDeDescarte, string> = {
  ya_pagada: 'Ya se pagó después del corte',
  pagada_antes_del_corte: 'Se había pagado antes del corte',
  no_se_debe: 'No se debe',
  prescrita: 'Prescrita',
};

export const AYUDA_DE_LA_NATURALEZA =
  'Qué es esta deuda. El mismo tercero puede ser proveedor en una deuda y socio en otra; Contabilidad no debe presentar como «Proveedores» lo que no lo es.';

export const TEXTO_DE_NO_SE_DEBE: TextoLegal = {
  texto:
    'Si la deuda no existe porque hubo devolución, descuento o bonificación, pida al proveedor su nota de crédito y regístrela en Libro de compras en el mes en que la reciba: rebaja el crédito fiscal (Ley del IVA, art. 17). Si el proveedor anuló la factura y la empresa ya había tomado su crédito fiscal, ese crédito se quita, y si el mes ya se declaró, se rectifica la declaración. Si la empresa no tomó crédito fiscal por esa compra (por ejemplo, pequeño contribuyente o compra exenta), no hay nada que ajustar en el IVA. Si no se debe por otro motivo (cheque duplicado, error del sistema anterior), anote el motivo y guarde el respaldo.',
  pendienteDeCotejo: false,
};

/** Con plazos del Código Civil (arts. 1501, 1506, 1508 y 1514); cotejado por el contador. */
export const textoDePrescripcion = (fechaDelCheque: string): TextoLegal => ({
  texto: `La prescripción no borra la deuda por sí sola: la extingue cuando el deudor la hace valer (Código Civil, art. 1501). En general son 5 años desde que la deuda se pudo cobrar (art. 1508); 2 años para honorarios, sueldos y servicios, el precio de lo que vendió un comerciante y los alquileres (art. 1514). El plazo vuelve a empezar si la empresa reconoció la deuda ante el acreedor (de palabra, por escrito o con hechos, como entregarle este cheque fechado el ${fechaDelCheque}) o si pagó una parte (art. 1506). Si es una remuneración, rige el Código de Trabajo. Confirme con su abogado o contador que el plazo se cumplió.`,
  pendienteDeCotejo: false,
});

export const TEXTO_DE_PAGADA_ANTES: TextoLegal = {
  texto:
    'El sistema anterior pagó dos veces: quedará un saldo a favor de la empresa con este proveedor (se asienta contra Proveedores y Acreedores varios).',
  pendienteDeCotejo: false,
};

export const TEXTO_DE_YA_PAGADA: TextoLegal = {
  texto:
    'Se liga el pago hecho en Bancos a esta decisión (concepto «Pago a proveedor»): así no se registra dos veces. Solo aparecen pagos de Bancos que ningún otro módulo contabiliza.',
  pendienteDeCotejo: false,
};

export const AVISO_DEL_PAGO_SUSTITUTO_DISTINTO =
  'El monto de este pago es distinto del cheque anulado. Puede ser correcto (se pudo pagar otro monto); la diferencia la verá Contabilidad.';

export const AYUDA_DE_RECONOCER =
  'Se creará un cargo por pagar por el monto del cheque, a nombre del proveedor que elija, con la fecha de la anulación. Quedará registrado: autorícelo y páguelo como cualquier otro. No entra al Libro de compras.';

/** Los textos de la bandeja que citan una ley o norma y siguen sin cotejarse. */
export function textosPendientesDeCotejo(): TextoLegal[] {
  return [textoDePrescripcion('dd/mm/aaaa'), TEXTO_DE_NO_SE_DEBE, TEXTO_DE_PAGADA_ANTES, TEXTO_DE_YA_PAGADA].filter(
    (t) => t.pendienteDeCotejo,
  );
}

/** Módulos que pueden registrar un pago en efectivo (clave → nombre); solo se ofrecen los activos. */
export const MODULOS_DE_PAGO_EN_EFECTIVO: Record<string, string> = {
  'caja-chica': 'Caja chica',
  'cuentas-por-liquidar': 'Cuentas por liquidar',
  'activos-fijos': 'Activos fijos',
  inventarios: 'Inventarios',
};

/** Dónde se encuentra de verdad el código del documento, por módulo (hoy ninguna ficha lo muestra aparte; pendiente AP-7). */
const DONDE_SE_COPIA: Record<string, string> = {
  'caja-chica':
    'En Caja chica no hay ficha de gasto: abra el fondo, la reposición o el vale y copie el código largo que va al final de la dirección de la página',
  'cuentas-por-liquidar':
    'Abra el documento en Cuentas por liquidar y copie el código largo del final de la dirección de la página',
  'activos-fijos': 'Abra el documento en Activos fijos y copie el código largo del final de la dirección de la página',
  inventarios: 'Abra el documento en Inventarios y copie el código largo del final de la dirección de la página',
};

/** Ayuda del campo del documento: es un código de 36 caracteres con guiones y se copia de la dirección de la página, no de un número. */
export function ayudaDelDocumentoDelPago(modulo: string): string {
  const donde =
    DONDE_SE_COPIA[modulo] ??
    'Abra el documento en el módulo elegido y copie el código largo del final de la dirección de la página';
  return `${donde}. Son 36 caracteres con guiones, no el número del documento. En la app instalada la dirección no se ve: ábralo desde el navegador.`;
}
