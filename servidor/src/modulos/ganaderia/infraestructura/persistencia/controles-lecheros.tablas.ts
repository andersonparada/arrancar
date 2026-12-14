import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, numeric, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { DESTINOS_DE_CONTROL, type DestinoDeControl } from '../../dominio/control-lechero.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { jornadas } from './jornadas.tablas.js';
import { colgandoDeLaHembra } from './reproduccion.restricciones.js';

/**
 * Los litros de una hembra en un día (`diseno-ganaderia.md` §5.14, GP-6): opcional, apagado por omisión en la
 * configuración. No sustituye al ordeño: el tanque manda y el balance muestra la diferencia. `retiro_forzado` lo marca
 * solo el caso de uso al aceptar el forzado de un retiro de leche (con auditoría `autorizar`). Una medición por hembra y
 * día; `clave_de_captura` hace idempotente el reintento con mala señal. Se lee y escribe con la seguridad por empresa y
 * por la finca de la hembra (política de padre).
 */
export const controlesLecheros = esquemaGanaderia.table(
  'controles_lecheros',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    hembraId: uuid().notNull(),
    fecha: date().notNull(),
    litros: numeric({ precision: 6, scale: 2 }).notNull(),
    destino: text().$type<DestinoDeControl>().default('venta').notNull(),
    retiroForzado: boolean().default(false).notNull(),
    jornadaId: uuid(),
    claveDeCaptura: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...colgandoDeLaHembra('controles_lecheros', 'hembraId', t),
    foreignKey({
      name: 'controles_lecheros_jornada_fk',
      columns: [t.jornadaId, t.empresaId],
      foreignColumns: [jornadas.id, jornadas.empresaId],
    }),
    unique('controles_lecheros_hembra_fecha_unico').on(t.hembraId, t.fecha),
    uniqueIndex('controles_lecheros_clave_de_captura_unica')
      .on(t.empresaId, t.claveDeCaptura)
      .where(sql`${t.claveDeCaptura} is not null`),
    index('controles_lecheros_fecha_idx').on(t.empresaId, t.fecha.desc()),
    index('controles_lecheros_jornada_idx')
      .on(t.jornadaId)
      .where(sql`${t.jornadaId} is not null`),
    check('controles_lecheros_litros_positivos', sql`${t.litros} > 0`),
    check('controles_lecheros_destino_valido', sql`${t.destino} in (${enSql(DESTINOS_DE_CONTROL)})`),
  ],
);
