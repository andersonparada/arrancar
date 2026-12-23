export const CLAVE_SUBPRODUCTO_TRAS_CIERRE = 'cultivos.cosechas.subproducto_tras_cierre';
export const CLAVE_SUBPRODUCTO_APARTE = 'cultivos.cosechas.subproducto_aparte';

/** La advertencia del 31 de diciembre: lo que el contador debe confirmar antes de elegir «otros ingresos». */
export const ADVERTENCIA_DEL_31_DE_DICIEMBRE =
  'En el régimen sobre las utilidades, «Otros ingresos» puede adelantar renta si hay un 31 de diciembre entre la cosecha y la venta. Confírmelo con el contador de la empresa antes de elegirlo.';

/** El control está en el servidor: sin el enlace del rol, la cosecha se rechaza (`otros_ingresos_sin_enlace`). */
export const AVISO_DEL_ENLACE_DE_OTROS_INGRESOS =
  'Con Contabilidad activa, hay que enlazar antes la cuenta de otros ingresos de subproductos, o la de otros ingresos, en Contabilidad. Sin ese enlace, la cosecha se rechaza.';

/** Qué hace cada valor, dicho para quien administra la empresa. */
const AYUDA_POR_VALOR: Record<string, string> = {
  rechazar: 'No recibe subproductos con el ciclo cerrado: se venden directo como otro ingreso.',
  costo_cero: 'Entran a la bodega a costo cero, solo si son de poca importancia.',
  otros_ingresos: 'Entran a su valor neto realizable contra otros ingresos.',
};

/** Lo que se agrega con «otros ingresos»: el enlace contable (solo con Contabilidad) y la advertencia de diciembre. */
const notasDeOtrosIngresos = (conContabilidad: boolean): string[] => [
  ...(conContabilidad ? [AVISO_DEL_ENLACE_DE_OTROS_INGRESOS] : []),
  ADVERTENCIA_DEL_31_DE_DICIEMBRE,
];

/** La ayuda del campo según lo elegido: lo que hace ese valor y, si es «otros ingresos», la advertencia. */
export function ayudaDeSubproductoTrasCierre(valor: unknown, conContabilidad: boolean): string {
  const queHace =
    AYUDA_POR_VALOR[String(valor ?? '')] ?? 'Elija qué pasa con los subproductos que salen con el ciclo ya cerrado.';
  return valor === 'otros_ingresos' ? [queHace, ...notasDeOtrosIngresos(conContabilidad)].join(' ') : queHace;
}

/**
 * El aviso, sin bloquear, cuando los subproductos sueltos se rechazan pero con el ciclo cerrado se aceptan: lo
 * normal es lo contrario. Vacío si no hay contradicción.
 */
export function avisoDeSubproductosContradictorios(aparte: unknown, trasElCierre: unknown): string {
  return aparte === 'rechazar' && trasElCierre !== 'rechazar' && trasElCierre !== undefined && trasElCierre !== null
    ? 'Los subproductos sueltos están en «rechazar» y con el ciclo cerrado se aceptan: lo habitual es aceptarlos igual antes y después del cierre. Revise si es lo que quiere.'
    : '';
}
