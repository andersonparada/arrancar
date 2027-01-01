/** Lo que se le dice al usuario cuando la base rechaza algo de Órdenes de compra, por el nombre de la restricción. */
export const LLAVES_DE_COMPRAS: Readonly<Record<string, string>> = {
  ordenes_proveedor_fk: 'El proveedor tiene órdenes de compra: no se puede eliminar, inactívelo.',
  ordenes_localidad_fk: 'La localidad tiene órdenes de compra: no se puede eliminar, inactívela.',
  ordenes_departamento_fk: 'El departamento tiene órdenes de compra: no se puede eliminar, inactívelo.',
  lineas_de_ordenes_concepto_fk: 'El concepto está en órdenes de compra: no se puede eliminar, inactívelo.',
  lineas_de_ordenes_articulo_fk: 'El producto está en órdenes de compra: no se puede eliminar, inactívelo.',
  lineas_de_ordenes_unidad_fk: 'La unidad está en órdenes de compra: no se puede eliminar, inactívela.',
  lineas_de_ordenes_combustible_fk: 'El combustible está en órdenes de compra: no se puede eliminar, inactívelo.',
};

/** Lo que rechazan los disparadores (`AR010`): el mensaje de la base es la clave. */
export const PROTECCIONES_DE_COMPRAS: Readonly<Record<string, string>> = {
  orden_no_editable: 'La orden ya no se puede cambiar así: vuelva a abrirla.',
};
