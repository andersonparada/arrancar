import { index, jsonb, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { esquemaCore } from '../../../compartido/infraestructura/persistencia/esquema-core.tablas.js';
import { idPrimario } from '../../../base-datos/columnas.js';
import { usuarios } from '../../../identidad/infraestructura/persistencia/usuarios.tablas.js';
import { empresas } from '../../../cuentas/infraestructura/persistencia/empresas.tablas.js';

/**
 * Todo lo que soporte (superacceso) hace y queda anotado: entradas a empresas (también las propias), cada escritura con
 * su resultado, cada rechazo y las consultas entre cuentas. Solo se agrega; borrar a su autor no lo borra.
 */
export const bitacoraSuperacceso = esquemaCore.table(
  'bitacora_superacceso',
  {
    id: idPrimario(),
    usuarioId: uuid()
      .notNull()
      .references(() => usuarios.id, { onDelete: 'restrict' }),
    empresaId: uuid().references(() => empresas.id, { onDelete: 'set null' }),
    accion: text().notNull(),
    detalle: jsonb(),
    direccionIp: text(),
    creadoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('bitacora_superacceso_fecha_idx').on(t.creadoEn)],
);
