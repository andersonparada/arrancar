import {
  TIPOS_DE_CONTROL,
  TIPOS_DE_DEVOLUCION,
  TIPOS_SIN_FACTURA,
  TIPOS_SIN_NOTAS,
} from '../../dominio/clase-del-cargo.js';

/** Las gemelas SQL de `dominio/clase-del-cargo.ts`, sobre la columna `tipo` que se les diga (texto para `sql.raw`). */

const enLista = (columna: string, tipos: readonly string[]): string =>
  `${columna} in (${tipos.map((tipo) => `'${tipo}'`).join(', ')})`;

export const condicionDeControl = (columna: string): string => enLista(columna, TIPOS_DE_CONTROL);
export const condicionSinFactura = (columna: string): string => enLista(columna, TIPOS_SIN_FACTURA);
export const condicionConFactura = (columna: string): string => `not ${condicionSinFactura(columna)}`;
export const condicionDeDevolucion = (columna: string): string => enLista(columna, TIPOS_DE_DEVOLUCION);
export const condicionConNotas = (columna: string): string => `not ${enLista(columna, TIPOS_SIN_NOTAS)}`;

/** La columna `tipo` de `documentos` cuando la consulta no le pone alias. */
export const TIPO_DEL_DOCUMENTO = 'cuentas_por_cobrar.documentos.tipo';

/** `'control'` o `'formal'`, según con qué recibo se cobra. */
export const claseSegunTipo = (columna: string): string =>
  `case when ${condicionDeControl(columna)} then 'control' else 'formal' end`;
