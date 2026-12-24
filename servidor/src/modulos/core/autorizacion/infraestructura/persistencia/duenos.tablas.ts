import { sql } from 'drizzle-orm';
import { check, index, pgPolicy, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { empresaDeLaTransaccion, idPrimario, rolAplicacion } from '../../../base-datos/columnas.js';
import { esquemaCore } from '../../../compartido/infraestructura/persistencia/esquema-core.tablas.js';
import { empresas } from '../../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../identidad/infraestructura/persistencia/usuarios.tablas.js';

/** La empresa activa ve los suyos y soporte, todos; solo soporte nombra y retira. */
const politicasDeDuenos = () => [
  pgPolicy('leer_en_la_empresa_o_soporte', {
    as: 'permissive',
    for: 'select',
    to: rolAplicacion,
    using: sql.raw(`empresa_id = ${empresaDeLaTransaccion} or core.transaccion_de_superacceso()`),
  }),
  pgPolicy('nombrar_solo_soporte', {
    as: 'permissive',
    for: 'insert',
    to: rolAplicacion,
    withCheck: sql`core.transaccion_de_superacceso()`,
  }),
  pgPolicy('retirar_solo_soporte', {
    as: 'permissive',
    for: 'update',
    to: rolAplicacion,
    using: sql`core.transaccion_de_superacceso()`,
    withCheck: sql`core.transaccion_de_superacceso()`,
  }),
];

/**
 * Quién es el dueño o representante legal de cada empresa (`docs/modulos/diseno-ventas-y-caja.md`, CXC-DG §8). La
 * escribe solo soporte: nadie se nombra a sí mismo. Nada se borra; el retiro se anota una vez. El disparador
 * `core.proteger_duenos_de_empresas` pone quién y cuándo.
 */
export const duenosDeEmpresas = esquemaCore.table(
  'duenos_de_empresas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    usuarioId: uuid()
      .notNull()
      .references(() => usuarios.id),
    /** Quién lo pidió y con qué se comprobó. */
    motivo: text().notNull(),
    designadoPor: uuid()
      .notNull()
      .references(() => usuarios.id),
    designadoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
    retiradoPor: uuid().references(() => usuarios.id),
    retiradoEn: timestamp({ withTimezone: true }),
    motivoDeRetiro: text(),
  },
  (t) => [
    uniqueIndex('duenos_de_empresas_vigente_unico')
      .on(t.empresaId, t.usuarioId)
      .where(sql`${t.retiradoEn} is null`),
    index('duenos_de_empresas_usuario_idx').on(t.usuarioId),
    check('duenos_de_empresas_motivo_valido', sql`char_length(btrim(${t.motivo})) between 5 and 300`),
    check(
      'duenos_de_empresas_retiro_completo',
      sql`num_nulls(${t.retiradoPor}, ${t.retiradoEn}, ${t.motivoDeRetiro}) in (0, 3)`,
    ),
    check('duenos_de_empresas_motivo_de_retiro_valido', sql`char_length(btrim(${t.motivoDeRetiro})) between 5 and 300`),
    ...politicasDeDuenos(),
  ],
);
