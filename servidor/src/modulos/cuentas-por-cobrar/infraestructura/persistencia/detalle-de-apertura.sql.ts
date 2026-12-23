import { sql, type SQL } from 'drizzle-orm';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { cobros } from './cobros.tablas.js';
import { ETIQUETA } from './pares-entre-clases.sql.js';

/** Solo para lo aplicado a la cuenta de apertura, que se muestra con su detalle. */
const deApertura = <T>(valor: SQL) => sql<T | null>`case when ${cobros.forma} = 'cuenta_de_apertura' then ${valor} end`;

const documentosAplicados = sql`(select string_agg(${sql.raw(ETIQUETA('d'))}, ', ' order by d.fecha_emision, d.numero)
  from cuentas_por_cobrar.aplicaciones_de_cobros a
  join cuentas_por_cobrar.documentos d on d.id = a.cargo_id
  where a.cobro_id = ${cobros.id})`;

const quienRegistro = sql`(select nullif(trim(u.nombres || ' ' || u.apellidos), '') from ${usuarios} u
  where u.id = ${cobros.creadoPor})`;

/** El motivo, los documentos y quién registró lo aplicado a la cuenta de apertura. */
export const columnasDeApertura = {
  motivo: deApertura<string>(sql`${cobros.motivo}`),
  documentos: deApertura<string>(documentosAplicados),
  registradoPor: deApertura<string>(quienRegistro),
};
