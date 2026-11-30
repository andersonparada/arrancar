import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { OrigenDeLaDisputa, SituacionDeLaDisputa } from '../../dominio/disputa-de-anulacion.js';
import { documentos } from './documentos.tablas.js';
import { esquemaLibroDeCompras } from './esquema.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'documentoId'
  | 'causaDelDocumento'
  | 'motivo'
  | 'pruebaDePago'
  | 'archivoDePruebaId'
  | 'periodoLimite'
  | 'situacion'
  | 'documentoNuevoId'
  | 'motivoDelCierre'
  | 'cerradaEn'
  | 'origen'
  | 'id',
  AnyPgColumn
>;

/** Valores permitidos, textos de 1 a 300 caracteres y el cierre que va completo o no va. */
const restriccionesDeLaDisputa = (t: Columnas) => [
  check('disputas_situacion_valida', sql`${t.situacion} in ('abierta', 'retirada', 'aclarada')`),
  check(
    'disputas_origen_valido',
    sql`${t.origen} in ('libro-de-compras', 'caja-chica', 'cuentas-por-pagar', 'cuentas-por-liquidar')`,
  ),
  check('disputas_causa_constante', sql`${t.causaDelDocumento} = 'fel_anulada_por_el_emisor'`),
  check(
    'disputas_cierre_completo',
    sql`(${t.situacion} = 'abierta') = (${t.cerradaEn} is null) and (${t.cerradaEn} is null) = (${t.motivoDelCierre} is null)`,
  ),
  check('disputas_aclarada_con_documento', sql`(${t.situacion} = 'aclarada') = (${t.documentoNuevoId} is not null)`),
  check('disputas_periodo_primer_dia', sql`${t.periodoLimite} = date_trunc('month', ${t.periodoLimite})::date`),
  check('disputas_motivo_rango', textoRecortado(t.motivo, 300)),
  check('disputas_prueba_de_pago_rango', textoRecortado(t.pruebaDePago, 300)),
  check('disputas_motivo_del_cierre_rango', textoRecortado(t.motivoDelCierre, 300)),
];

/** La llave compuesta exige un documento anulado por su emisor; solo hay una disputa abierta por documento. */
const llavesDeLaDisputa = (t: Columnas) => [
  foreignKey({
    name: 'disputas_documento_fk',
    columns: [t.documentoId, t.empresaId, t.causaDelDocumento],
    foreignColumns: [documentos.id, documentos.empresaId, documentos.causaDeAnulacion],
  }),
  foreignKey({
    name: 'disputas_documento_nuevo_fk',
    columns: [t.documentoNuevoId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  unique('disputas_id_empresa_unico').on(t.id, t.empresaId),
  uniqueIndex('disputas_una_abierta_por_documento')
    .on(t.documentoId)
    .where(sql`${t.situacion} = 'abierta'`),
  uniqueIndex('disputas_documento_nuevo_unico')
    .on(t.documentoNuevoId)
    .where(sql`${t.documentoNuevoId} is not null`),
  index('disputas_abiertas_por_vencer_idx')
    .on(t.empresaId, t.periodoLimite)
    .where(sql`${t.situacion} = 'abierta'`),
  index('disputas_documento_idx').on(t.documentoId),
  index('disputas_archivo_idx').on(t.archivoDePruebaId),
];

/**
 * Una disputa de anulación: la empresa no reconoce que el emisor haya anulado la FEL. Es una marca sobre un documento
 * que sigue `anulado` (no da crédito); guarda el motivo, la prueba de pago, el último período con crédito y cómo se
 * cerró. Nada se borra: la historia de la disputa se conserva.
 */
export const disputasDeAnulacion = esquemaLibroDeCompras.table(
  'disputas_de_anulacion',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    documentoId: uuid().notNull(),
    /** Constante: solo sirve para que la llave compuesta exija que el emisor anuló la FEL. */
    causaDelDocumento: text().notNull().default('fel_anulada_por_el_emisor'),
    motivo: text().notNull(),
    pruebaDePago: text().notNull(),
    archivoDePruebaId: uuid().references(() => archivos.id),
    /** Primer día del último período con crédito (emisión más dos meses). */
    periodoLimite: date().notNull(),
    situacion: text().$type<SituacionDeLaDisputa>().notNull().default('abierta'),
    documentoNuevoId: uuid(),
    motivoDelCierre: text(),
    cerradaEn: timestamp({ withTimezone: true }),
    cerradaPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
    origen: text().$type<OrigenDeLaDisputa>().notNull().default('libro-de-compras'),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...restriccionesDeLaDisputa(t), ...llavesDeLaDisputa(t), politicaPorEmpresa()],
);
