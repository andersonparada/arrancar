import { boolean, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { esquemaCore } from '../../../compartido/infraestructura/persistencia/esquema-core.tablas.js';
import { idPrimario, marcasDeTiempo } from '../../../base-datos/columnas.js';
import { usuarios } from '../../../identidad/infraestructura/persistencia/usuarios.tablas.js';

/** Suscriptor del SaaS. Agrupa empresas y define qué módulos tiene contratados. */
export const cuentas = esquemaCore.table('cuentas', {
  id: idPrimario(),
  nombre: text().notNull(),
  activa: boolean().notNull().default(true),
  /** Cuándo el propietario cambió la contraseña que le puso soporte. Se llena una vez y nunca se vacía (SOP-1c). */
  altaTerminadaEn: timestamp({ withTimezone: true }),
  /** A quién se le abrió la cuenta: el alta termina cuando él cambia su contraseña, tenga el rol que tenga. */
  propietarioDelAltaId: uuid().references(() => usuarios.id, { onDelete: 'restrict' }),
  /** Ya era usuario de otra cuenta: el cambio se le pide solo al entrar a esta, sin bloquearle las demás. */
  propietarioYaExistia: boolean().notNull().default(false),
  ...marcasDeTiempo,
});

export const cuentaModulos = esquemaCore.table(
  'cuenta_modulos',
  {
    cuentaId: uuid()
      .notNull()
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    moduloClave: text().notNull(),
    activadoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.cuentaId, t.moduloClave] })],
);
