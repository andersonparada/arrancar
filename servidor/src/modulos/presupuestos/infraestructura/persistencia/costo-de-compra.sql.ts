import { sql } from 'drizzle-orm';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';

/** Lo que cuesta una línea: su total menos el IVA que da crédito (incluye IDP, exento y otros impuestos). */
export const costoDeLaLinea = sql`(${lineasDeDocumento.total} - ${lineasDeDocumento.iva} + ${lineasDeDocumento.ivaNoAcreditable})`;

/** La nota de crédito resta. */
export const signoDelDocumento = sql`(case when ${documentos.tipo} = 'nota_de_credito' then -1 else 1 end)`;
