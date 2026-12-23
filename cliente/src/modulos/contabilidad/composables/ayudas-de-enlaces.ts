/** Ayudas fijas de la pantalla de enlaces (`docs/modulos/diseno-contabilidad.md`, CT-INV); las reglas son del servidor. */
export const AYUDA_DE_ROL: Partial<Record<string, string>> = {
  retiros_del_propietario:
    'Empresa individual: la cuenta de capital o de retiros del propietario. Sociedad: la cuenta por cobrar al socio. Confírmelo con su contador.',
  faltantes_de_inventario:
    '«Con soporte» es el faltante con el número del acta o de la denuncia y su archivo. Qué es deducible lo confirma su contador.',
};

/** Por `rol|llave`. */
export const AYUDA_DE_LLAVE: Partial<Record<string, string>> = {
  'entradas_sin_compra|existencia_inicial': 'Si esta mercadería la aportó el dueño, regístrela como aporte.',
};
