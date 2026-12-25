/** Textos y requisitos de «Pagar con el dinero guardado»: el efectivo cobrado sin caja que paga facturas de un proveedor. */
export const RUTA_DE_PAGAR_CON_LO_GUARDADO = 'cuentas-por-pagar.pagos.con-dinero-guardado';

export const DESDE_LO_GUARDADO = 'Del dinero guardado de las ventas';

export const PERMISO_DE_PAGAR_EN_EFECTIVO = 'cuentas-por-pagar.pagos.pagar-en-efectivo';
export const PERMISO_DE_SACAR_LO_GUARDADO = 'cuentas-por-cobrar.salidas-de-valores.crear';
/** Quien guarda el dinero cobrado sin caja: sin ese módulo la opción no se ofrece. */
export const MODULO_DEL_DINERO_GUARDADO = 'cuentas-por-cobrar';

export const TEXTOS_DE_LO_GUARDADO = {
  titulo: 'Pagar con el dinero guardado',
  descripcion:
    'Pague facturas de un proveedor con el efectivo que se cobró sin caja y todavía está guardado. Queda el pago y la salida del dinero, de una vez.',
  antesDeContar:
    'Páguelo antes de contar el dinero. Si ya lo contó, use la fecha de hoy y escriba en el motivo qué día salió.',
  faltanteAjustado: 'Si este dinero ya se ajustó como faltante, anule antes ese ajuste.',
  ayudaDelMotivo: 'Con una fecha anterior a hoy es obligatorio: queda escrito en la salida del dinero.',
};
