import { sql } from 'drizzle-orm';
import { check, index, pgPolicy, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import {
  deLaTransaccion,
  idPrimario,
  politicasDeEscrituraPorCuenta,
  rolAplicacion,
  usuarioDeLaTransaccion,
} from '../../../base-datos/columnas.js';
import { esquemaCore } from '../../../compartido/infraestructura/persistencia/esquema-core.tablas.js';
import { cuentas } from '../../../cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { usuarios } from './usuarios.tablas.js';

const enLaCuenta = "cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid";

/** Se agregan y se leen dentro de la cuenta; «Entendido» solo lo marca su destinatario, y nunca soporte. */
const politicasDeAvisos = () => [
  pgPolicy('leer_en_la_cuenta', { as: 'permissive', for: 'select', to: rolAplicacion, using: sql.raw(enLaCuenta) }),
  pgPolicy('avisar_en_la_cuenta', {
    as: 'permissive',
    for: 'insert',
    to: rolAplicacion,
    withCheck: sql.raw(enLaCuenta),
  }),
  pgPolicy('entender_el_propio', {
    as: 'permissive',
    for: 'update',
    to: rolAplicacion,
    using: sql.raw(`${enLaCuenta} and usuario_id = ${usuarioDeLaTransaccion}`),
    withCheck: sql.raw(`${enLaCuenta} and usuario_id = ${usuarioDeLaTransaccion}`),
  }),
];

/**
 * El aviso dentro de la aplicación del fin del alta y de cada recuperación, uno por persona con acceso total
 * (SOP-1c). No se borra: sin marcar no tiene plazo, y marcado sigue a la vista 30 días desde que se marcó.
 */
export const avisosDeLaCuenta = esquemaCore.table(
  'avisos_de_la_cuenta',
  {
    id: idPrimario(),
    cuentaId: uuid()
      .notNull()
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    usuarioId: uuid()
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    suceso: text().$type<'fin_del_alta' | 'recuperacion'>().notNull(),
    /** A quién se le cambió la contraseña: al propietario al terminar el alta, o al recuperado. */
    sobreUsuarioId: uuid()
      .notNull()
      .references(() => usuarios.id, { onDelete: 'restrict' }),
    motivo: text(),
    recuperacionAnteriorEn: timestamp({ withTimezone: true }),
    ocurridoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
    entendidoEn: timestamp({ withTimezone: true }),
  },
  (t) => [
    index('avisos_de_la_cuenta_destinatario_idx').on(t.cuentaId, t.usuarioId),
    check('avisos_de_la_cuenta_suceso', sql`${t.suceso} in ('fin_del_alta', 'recuperacion')`),
    ...politicasDeAvisos(),
  ],
);

/**
 * A quién le puso contraseña, ya terminada el alta, alguien de la empresa con acceso total: con eso la empresa dice
 * que lo conoce y soporte lo puede recuperar (SOP-1c). La fecha y el autor los pone un disparador, que además
 * rechaza a soporte.
 */
export const contrasenasPuestasPorLaEmpresa = esquemaCore.table(
  'contrasenas_puestas_por_la_empresa',
  {
    cuentaId: uuid()
      .notNull()
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    usuarioId: uuid()
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    puestaPor: uuid().notNull().default(deLaTransaccion.usuario()),
    puestaEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.cuentaId, t.usuarioId] }), ...politicasDeEscrituraPorCuenta({ sinBorrar: true })],
);
