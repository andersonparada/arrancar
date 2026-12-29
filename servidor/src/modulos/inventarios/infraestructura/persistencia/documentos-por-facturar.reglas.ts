import { sql } from 'drizzle-orm';
import { check, foreignKey, index, text, uniqueIndex, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { CLASES_POR_FACTURAR } from '../../dominio/documento.js';

/** Las columnas de `documentos` que solo llevan «Me llegó» y su devolución; el resto de documentos las deja nulas. */
export const columnasPorFacturar = {
  proveedorId: uuid(),
  /** La cuenta del proveedor: la llave compuesta impide citar el de otra cuenta. */
  cuentaId: uuid(),
  numeroDeVale: text(),
  /** Solo en la entrada: la foto vigente; las reemplazadas quedan en `fotos_reemplazadas_de_vales`. */
  archivoDelValeId: uuid(),
  claveDeIdempotencia: uuid(),
  hashDelContenido: text(),
};

type Columnas = Record<
  | keyof typeof columnasPorFacturar
  | 'clase'
  | 'empresaId'
  | 'estado'
  | 'creadoPor'
  | 'fecha'
  | 'documentoRelacionadoId',
  AnyPgColumn
>;

const esEntrada = (t: Columnas) => sql`${t.clase} = 'entrada_por_facturar'`;

const reglas = (t: Columnas) => [
  check(
    'documentos_proveedor_segun_clase',
    sql`(${t.clase} in (${enSql(CLASES_POR_FACTURAR)})) = (${t.proveedorId} is not null)`,
  ),
  check('documentos_proveedor_completo', sql`(${t.proveedorId} is null) = (${t.cuentaId} is null)`),
  check(
    'documentos_vale_solo_en_entrada',
    sql`(${t.numeroDeVale} is null and ${t.archivoDelValeId} is null) or ${esEntrada(t)}`,
  ),
  check(
    'documentos_vale_largo',
    sql`${t.numeroDeVale} is null or char_length(btrim(${t.numeroDeVale})) between 1 and 60`,
  ),
  check(
    'documentos_devolucion_sin_factura_con_entrada',
    sql`${t.clase} <> 'devolucion_por_facturar' or ${t.documentoRelacionadoId} is not null`,
  ),
  check('documentos_clave_con_huella', sql`(${t.claveDeIdempotencia} is null) = (${t.hashDelContenido} is null)`),
];

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'documentos_proveedor_fk',
    columns: [t.proveedorId, t.cuentaId],
    foreignColumns: [proveedores.id, proveedores.cuentaId],
  }),
  foreignKey({
    name: 'documentos_foto_del_vale_fk',
    columns: [t.archivoDelValeId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
];

const indices = (t: Columnas) => [
  uniqueIndex('documentos_vale_unico')
    .on(t.empresaId, t.proveedorId, sql`lower(${t.numeroDeVale})`)
    .where(sql`${t.numeroDeVale} is not null and ${t.estado} = 'vigente'`),
  uniqueIndex('documentos_clave_unica')
    .on(t.empresaId, t.creadoPor, t.claveDeIdempotencia)
    .where(sql`${t.claveDeIdempotencia} is not null`),
  index('documentos_por_facturar_idx')
    .on(t.empresaId, t.proveedorId, t.fecha)
    .where(sql`${t.clase} = 'entrada_por_facturar' and ${t.estado} = 'vigente'`),
];

export const restriccionesPorFacturar = (t: Columnas) => [...reglas(t), ...llaves(t), ...indices(t)];
