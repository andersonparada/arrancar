import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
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

/** Por qué no se pudo leer la nomenclatura de Contabilidad. */
export type FalloDeLasCuentas = 'sin_permiso' | 'contabilidad_apagada' | 'red';

/** Lo que se le dice a quien no puede elegir la cuenta, según el motivo, y qué hacer. */
export const TEXTO_DEL_FALLO_DE_LAS_CUENTAS: Record<FalloDeLasCuentas, string> = {
  sin_permiso:
    'Para elegir la cuenta necesita poder ver el plan de cuentas de Contabilidad. Pídaselo a quien administra la empresa.',
  contabilidad_apagada:
    'Contabilidad no está activa para esta cuenta, así que no hay plan de cuentas donde elegirla. Pida que la activen o deje «Sin cuenta».',
  red: 'No se pudo cargar el plan de cuentas por un problema de conexión. Revise la señal y vuelva a abrir esta pantalla.',
};

/** Distingue el rechazo por permiso, el módulo apagado (403 con su mensaje) y la red o el servidor caídos. */
export function motivoDelFalloDeLasCuentas(error: unknown): FalloDeLasCuentas {
  if (!(error instanceof ErrorApi) || error.estado !== 403) return 'red';
  return /módulo .* no está activo/i.test(error.message) ? 'contabilidad_apagada' : 'sin_permiso';
}

/** El texto de la opción que se hereda («Heredado: Recibir a costo cero»), no la clave interna. */
export function textoDeLaOpcionHeredada(efectivo: unknown, conCuenta: boolean): string {
  const opcion = opcionesDeSubproductoTrasCierre(conCuenta).find((o) => o.valor === efectivo);
  return `Heredado: ${opcion?.texto ?? String(efectivo ?? 'sin valor')}`;
}
