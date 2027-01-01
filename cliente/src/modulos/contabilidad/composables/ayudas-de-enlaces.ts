import {
  AYUDA_DE_APERTURA_POR_REGULARIZAR,
  type AyudaEnLista,
} from '@/modulos/core/utilidades/ayuda-de-apertura-por-regularizar';

/** Ayudas fijas de la pantalla de enlaces (`docs/modulos/diseno-contabilidad.md`, CT-INV); las reglas son del servidor. */
export const AYUDA_DE_ROL: Partial<Record<string, string | AyudaEnLista>> = {
  apertura_por_regularizar: AYUDA_DE_APERTURA_POR_REGULARIZAR,
  capital_del_propietario:
    'Solo empresa individual. Si la elige, al cerrar el año la ganancia o pérdida y sus retiros pasan a esta cuenta; ' +
    'sin ella, la ganancia queda en Resultados acumulados. Confírmelo con su contador.',
  retiros_del_propietario:
    'Empresa individual: la cuenta de capital o de retiros del propietario. Sociedad: la cuenta por cobrar al socio. Confírmelo con su contador.',
  faltantes_de_inventario:
    '«Con soporte» es el faltante con el número del acta o de la denuncia y su archivo. Qué es deducible lo confirma su contador.',
  costos_pasados_a_produccion:
    'La cuenta que resta del gasto de sueldos y gas lo que ya entró al costo de los productos. Confírmelo con su contador.',
  costos_manuales_de_activos: {
    entrada:
      'La cuenta de donde sale cada costo escrito a mano: es la misma contra la que después se registra su pago. No use ' +
      'una cuenta que ya cuadra otro módulo, como la de proveedores.',
    puntos: [
      {
        caso: 'Costo de diciembre registrado en enero, con diciembre abierto',
        que:
          'si salió de una cuenta de gasto o de ingreso, la partida queda en enero contra «Ajustes de ejercicios ' +
          'anteriores». Si los estados del año anterior ya se autorizaron, no haga otra partida. Si todavía no, su ' +
          'contador puede hacer dos por el mismo monto: el 31 de diciembre, Debe la cuenta del activo y Haber la cuenta ' +
          'de donde salió el costo; el 1 de enero, Debe «Ajustes de ejercicios anteriores» y Haber la cuenta del ' +
          'activo. La cuenta del activo es «Construcciones en curso» si el bien aún no está en uso. A diciembre, la ' +
          'contabilidad y el registro de activos diferirán en ese monto.',
      },
      {
        caso: 'Costo del año anterior anulado en enero, con diciembre abierto',
        que: 'las mismas dos partidas, al revés.',
      },
      {
        caso: 'Declaración de impuestos',
        que: 'estas partidas no la corrigen. Su contador revisa si hay que rectificarla.',
      },
    ],
  },
};

/** Por `rol|llave`. */
export const AYUDA_DE_LLAVE: Partial<Record<string, string>> = {
  'entradas_sin_compra|existencia_inicial': 'Si esta mercadería la aportó el dueño, regístrela como aporte.',
  'costos_manuales_de_activos|importacion':
    'El proveedor del exterior o el anticipo. No incluya el IVA si le da crédito fiscal; lo que tenga factura se ' +
    'registra como compra.',
  'costos_manuales_de_activos|planilla_de_obra':
    'La cuenta donde la planilla ya cargó esos sueldos, para no contarlos dos veces. Si son de un año anterior, avise ' +
    'a su contador.',
  'costos_manuales_de_activos|compra_sin_factura':
    'La deuda o el anticipo que cancela el pago. Si el vendedor no factura, consulte si corresponde una factura especial.',
  'costos_manuales_de_activos|aporte': 'La cuenta de capital o de aportes.',
  'costos_manuales_de_activos|donacion_recibida':
    'Otros ingresos, o ingresos diferidos si tiene condiciones por cumplir. Lo que da un socio es un aporte.',
  'costos_manuales_de_activos|desmantelamiento': 'La provisión.',
  'costos_manuales_de_activos|otra': 'La que indique su contador.',
};

/** Las cuentas de paso: su saldo pendiente no se traslada solo al cambiarlas. */
const DE_PASO = new Set([
  'puente_de_apertura',
  'apertura_por_regularizar',
  'retenciones_de_apertura',
  'puente_compras_de_inventario',
  'puente_compras_de_activos',
]);

/** La corrección de un costo o una depreciación usa la cuenta de hoy: lo que haya en la anterior no se mueve solo. */
const DEL_ACTIVO = new Set(['activo_fijo', 'depreciacion_acumulada', 'construcciones_en_curso']);

/** Lo que conviene saber de la cuenta que se cambia o se quita de un rol (CT-ORI-m, H6 y H9). */
export function avisoDeLaCuentaAnterior(rol: string, cuenta: { codigo: string; nombre: string }): string {
  const correcciones = ` Las correcciones de lo ya contabilizado pueden seguir usando la cuenta ${cuenta.codigo} ${cuenta.nombre}.`;
  if (DEL_ACTIVO.has(rol))
    return `${correcciones} Si la cuenta anterior tiene saldo de los activos que usaban este enlace, traslade esa parte a la nueva con una partida.`;
  if (!DE_PASO.has(rol)) return correcciones;
  return `${correcciones} Si la cuenta anterior tiene saldo pendiente, trasládelo a la nueva con una partida: el cierre podría dejar de avisarlo.`;
}
