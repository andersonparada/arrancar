/** Lo que se le dice al usuario cuando la base rechaza algo de Presupuestos, por el nombre de la restricción. */
export const LLAVES_DE_PRESUPUESTOS: Readonly<Record<string, string>> = {
  origenes_rubro_fk: 'El rubro tiene cuentas o conceptos ligados: quítelos antes de cambiar lo que mide.',
  origenes_cuenta_fk:
    'La cuenta es origen de un rubro de presupuesto: quítela del rubro antes de eliminarla, o inactívela.',
  origenes_concepto_fk:
    'El concepto es origen de un rubro de presupuesto: quítelo del rubro antes de eliminarlo, o inactívelo.',
};

export const UNICOS_DE_PRESUPUESTOS: Readonly<Record<string, { mensaje: string; campo: string }>> = {
  presupuestos_rubros_nombre_unico: { mensaje: 'Ya existe un rubro con ese nombre.', campo: 'nombre' },
  origenes_cuenta_unica: { mensaje: 'Una de esas cuentas ya está en otro rubro.', campo: 'cuentaIds' },
  origenes_concepto_unico: {
    mensaje: 'Uno de esos conceptos ya está en otro rubro que mide lo mismo.',
    campo: 'conceptoIds',
  },
};
