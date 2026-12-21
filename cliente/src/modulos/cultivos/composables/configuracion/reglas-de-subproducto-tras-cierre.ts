import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { CuentaParaConfigurar } from '../../servicios/cuentas-para-configurar.api';

export const CLAVE_SUBPRODUCTO_TRAS_CIERRE = 'cultivos.cosechas.subproducto_tras_cierre';
export const CLAVE_SUBPRODUCTO_APARTE = 'cultivos.cosechas.subproducto_aparte';
export const CLAVE_CUENTA_OTROS_INGRESOS = 'cultivos.cosechas.cuenta_otros_ingresos_subproductos';

/** La advertencia del 31 de diciembre: lo que el contador debe confirmar antes de elegir «otros ingresos». */
export const ADVERTENCIA_DEL_31_DE_DICIEMBRE =
  'En el régimen sobre las utilidades, «Otros ingresos» puede adelantar renta si hay un 31 de diciembre entre la cosecha y la venta. Confírmelo con el contador de la empresa antes de elegirlo.';

/** Qué hace cada valor, dicho para quien administra la empresa. */
const AYUDA_POR_VALOR: Record<string, string> = {
  rechazar: 'No recibe subproductos con el ciclo cerrado: se venden directo en Ventas como otro ingreso.',
  costo_cero: 'Entran a la bodega a costo cero, solo si son de poca importancia.',
  otros_ingresos: 'Entran a su valor neto realizable contra la cuenta de otros ingresos.',
};

/** La ayuda del campo según lo elegido: lo que hace ese valor y, si es «otros ingresos», la advertencia. */
export function ayudaDeSubproductoTrasCierre(valor: unknown): string {
  const queHace =
    AYUDA_POR_VALOR[String(valor ?? '')] ?? 'Elija qué pasa con el rastrojo que sale con el ciclo ya cerrado.';
  return valor === 'otros_ingresos' ? `${queHace} ${ADVERTENCIA_DEL_31_DE_DICIEMBRE}` : queHace;
}

/** Las opciones del campo; «otros ingresos» no se puede elegir mientras la empresa no tenga su cuenta configurada. */
export function opcionesDeSubproductoTrasCierre(
  conCuenta: boolean,
): Array<OpcionDeRegistro & { deshabilitada?: boolean }> {
  return [
    { valor: 'rechazar', texto: 'Rechazar (vender directo en Ventas)' },
    { valor: 'costo_cero', texto: 'Recibir a costo cero' },
    {
      valor: 'otros_ingresos',
      texto: conCuenta
        ? 'Recibir como otros ingresos'
        : 'Recibir como otros ingresos (falta la cuenta de otros ingresos)',
      deshabilitada: !conCuenta,
    },
  ];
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

/** Las cuentas que se pueden elegir para otros ingresos: de resultados, de detalle, activas y acreedoras, por nombre. */
export function cuentasParaOtrosIngresos(cuentas: CuentaParaConfigurar[]): OpcionDeRegistro[] {
  return cuentas
    .filter((c) => c.esDeDetalle && c.activo && c.tipo === 'resultados' && c.naturaleza === 'acreedora')
    .map((c) => ({ valor: c.id, texto: `${c.nombre} (${c.codigo})` }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}
