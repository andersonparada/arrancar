/** Lo que rechazan las restricciones y disparadores de las labores (PL-DIA-3). */
export const UNICOS_DE_LABORES: Readonly<Record<string, string>> = {
  labores_nombre_unico: 'Ya existe una labor con ese nombre.',
  formas_de_labor_unica: 'Esa labor ya tiene una forma de pago igual (misma forma, variante y unidad).',
  formas_de_labor_predeterminada_unica: 'Otra persona acaba de cambiar la forma propuesta; vuelva a intentar.',
  precios_de_labor_vigencia_unica: 'Ya hay un precio vigente desde esa fecha: anúlelo antes de poner otro.',
};

export const PROTECCIONES_DE_LABORES: Readonly<Record<string, string>> = {
  forma_de_labor_en_uso: 'Esa forma de pago ya se usó en un día: inactívela y cree otra.',
};

export const LLAVES_DE_LABORES: Readonly<Record<string, string>> = {
  formas_de_labor_concepto_fk: 'Alguna labor se paga con este concepto: inactívelo en lugar de eliminarlo.',
  precios_de_labor_forma_fk: 'Esa forma de pago ya tiene precios, aunque estén anulados: inactívela.',
  precios_de_labor_localidad_fk: 'Algún precio de labor usa esta localidad: no se puede eliminar.',
};
