/** Textos aprobados del descarte (`diseno-inventarios.md`, INV-5d, «Textos» y la respuesta del 2026-12-23). */

export const AVISO_DE_DESCARTE_DE_NOTA =
  'La nota de crédito sale de esta bandeja y no se aplicará al inventario. El Libro de compras no cambia: esta línea no estaba marcada como inventario.';

export const AVISO_DE_COMPRA_POSTERIOR =
  'La línea dejará de ser inventario en el Libro de compras y volverá a ser gasto con su concepto. Si en realidad es un bien de uso, la marca de activo fijo no se pone desde aquí: se corrige en el libro (anular y registrar de nuevo, si importa la casilla del SAT-2237).';

export const AVISO_DE_COMPRA_ANTERIOR =
  'La línea dejará de ser inventario en el Libro de compras. Vuelve a ser gasto solo si elige «Es un gasto».';

export const AVISO_DE_COMPRA_EN_SALDOS =
  'La línea dejará de ser inventario en el Libro de compras y no vuelve a ser gasto, porque ya está en los saldos iniciales.';

export const AYUDA_PARA_DEVOLVER = 'Si se equivoca, búsquela en «Descartadas» y devuélvala a la bandeja.';

export const ENLACE_DE_SALDO_INICIAL = '¿Ya estaba en el saldo inicial?';

export const FALTA_LA_CAUSA = 'Elija por qué descarta esta compra anterior al inicio de la empresa.';

export const SIN_CAUSA = 'Sin causa. Para ponerla, devuélvala a la bandeja y descártela otra vez.';

export const NOMBRES_DE_CAUSA = { saldos_iniciales: 'Ya está en los saldos iniciales', gasto: 'Es un gasto' } as const;

export const AYUDAS_DE_CAUSA = {
  factura: {
    saldos_iniciales: 'Su costo ya está contado y no va al gasto.',
    gasto:
      'Vuelve a ser gasto con su concepto. Si la factura es de un año anterior, pregunte a su contador si ese gasto se puede deducir este año.',
  },
  nota: { saldos_iniciales: 'El saldo inicial ya la trae rebajada.', gasto: 'La nota no es de mercadería.' },
} as const;

export const CASILLA_DE_SALDO_INICIAL = {
  factura: {
    etiqueta: 'La mercadería ya estaba contada en el saldo inicial',
    ayuda: 'Márquela solo si la recibió antes de empezar en Arrancar y la contó. Su costo no va al gasto.',
  },
  nota: {
    etiqueta: 'El saldo inicial ya la trae rebajada',
    ayuda: 'Márquela solo si el conteo inicial ya descontaba esta nota.',
  },
} as const;
