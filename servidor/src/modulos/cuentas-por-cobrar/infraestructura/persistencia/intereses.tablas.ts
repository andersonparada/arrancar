import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import type { UsoDelCliente } from '../../dominio/intereses/pacto.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

const empresaId = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

/**
 * Cada vez que la empresa enciende o apaga el interés por mora, con su motivo y el aviso aceptado; quién y cuándo, en
 * la autoría. La última fila dice cómo está; sin filas está apagado, que es como viene de fábrica. Nunca se borra.
 */
export const activacionesDeIntereses = esquemaCuentasPorCobrar.table(
  'activaciones_de_intereses',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    encendido: boolean().notNull(),
    motivo: text().notNull(),
    versionDelAviso: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    index('activaciones_de_intereses_empresa_idx').on(t.empresaId, t.creadoEn),
    check('activaciones_de_intereses_con_aviso', sql`not ${t.encendido} or ${t.versionDelAviso} is not null`),
    politicaPorEmpresa(),
  ],
);

/**
 * El pacto escrito con un cliente. No se edita: otra tasa es otro pacto, y el anterior se cierra con `hasta`, así las
 * ventas anteriores conservan la suya. La referencia del banco queda como foto de con qué se revisó la tasa.
 */
export const pactosDeInteres = esquemaCuentasPorCobrar.table(
  'pactos_de_interes',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    cuentaId: uuid().notNull().default(deLaTransaccion.cuenta()),
    clienteId: uuid().notNull(),
    tasaAnual: numeric({ precision: 5, scale: 2 }).notNull(),
    diasDeGracia: integer().notNull(),
    desde: date().notNull(),
    hasta: date(),
    usoDelCliente: text().$type<UsoDelCliente>().notNull(),
    justificacionDelUso: text().notNull(),
    motivoDeLaTasa: text(),
    archivoId: uuid().notNull(),
    promedioDeReferencia: numeric({ precision: 5, scale: 2 }).notNull(),
    fuenteDeReferencia: text().notNull(),
    fechaDeReferencia: date().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'pactos_de_interes_cliente_fk',
      columns: [t.clienteId, t.cuentaId],
      foreignColumns: [clientes.id, clientes.cuentaId],
    }),
    foreignKey({
      name: 'pactos_de_interes_archivo_fk',
      columns: [t.archivoId, t.empresaId],
      foreignColumns: [archivos.id, archivos.empresaId],
    }),
    uniqueIndex('pactos_de_interes_en_pie_unico')
      .on(t.empresaId, t.clienteId)
      .where(sql`${t.hasta} is null`),
    index('pactos_de_interes_cliente_idx').on(t.clienteId),
    check('pactos_de_interes_tasa_positiva', sql`${t.tasaAnual} > 0`),
    check('pactos_de_interes_gracia', sql`${t.diasDeGracia} >= 0`),
    check('pactos_de_interes_fechas', sql`${t.hasta} is null or ${t.hasta} >= ${t.desde}`),
    check('pactos_de_interes_uso', sql`${t.usoDelCliente} in ('reventa', 'produccion')`),
    politicaPorEmpresa(),
  ],
);

/**
 * El interés de un cargo que una persona cobró con un documento (`documentado`) o perdonó antes de documentarlo
 * (`condonado`), con la foto del cálculo. El documento que lo cobra es un cargo más de la cartera y, por estar aquí,
 * no genera interés. Lo calculado y no confirmado no se guarda.
 */
export const interesesLiquidados = esquemaCuentasPorCobrar.table(
  'intereses_liquidados',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    clienteId: uuid().notNull(),
    cargoId: uuid().notNull(),
    tipo: text().$type<'documentado' | 'condonado'>().notNull(),
    documentoDeInteresId: uuid(),
    importe: numeric({ precision: 14, scale: 2 }).notNull(),
    desde: date().notNull(),
    hasta: date().notNull(),
    capital: numeric({ precision: 14, scale: 2 }).notNull(),
    dias: integer().notNull(),
    tasaAnual: numeric({ precision: 5, scale: 2 }).notNull(),
    motivo: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'intereses_liquidados_cargo_fk',
      columns: [t.cargoId, t.empresaId, t.clienteId],
      foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
    }),
    foreignKey({
      name: 'intereses_liquidados_documento_fk',
      columns: [t.documentoDeInteresId, t.empresaId, t.clienteId],
      foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
    }),
    unique('intereses_liquidados_documento_cargo_unico').on(t.documentoDeInteresId, t.cargoId),
    index('intereses_liquidados_cargo_idx').on(t.cargoId),
    check('intereses_liquidados_importe_positivo', sql`${t.importe} > 0`),
    check(
      'intereses_liquidados_tipo',
      sql`(${t.tipo} = 'documentado' and ${t.documentoDeInteresId} is not null)
        or (${t.tipo} = 'condonado' and ${t.documentoDeInteresId} is null and ${t.motivo} is not null)`,
    ),
    politicaPorEmpresa(),
  ],
);
