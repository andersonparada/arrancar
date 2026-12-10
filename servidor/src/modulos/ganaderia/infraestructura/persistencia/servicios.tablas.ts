import { sql } from 'drizzle-orm';
import { date, foreignKey, index, integer, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { MetodoDeDiagnostico } from '../../dominio/diagnostico.js';
import type { ResultadoDeDiagnostico } from '../../dominio/estado-reproductivo.js';
import type { TipoDeServicio } from '../../dominio/servicio.js';
import { animales } from './animales.tablas.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { jornadas } from './jornadas.tablas.js';
import { colgandoDeLaHembra } from './reproduccion.restricciones.js';
import { reglasDeDiagnostico, reglasDeServicio } from './reproduccion.reglas.js';

/**
 * El servicio de una hembra (`diseno-ganaderia.md` §5.12). El toro es un animal propio o un texto (toro ajeno, pajilla
 * de semen); con los dos vacíos es la monta en potrero con varios toros. `clave_de_captura` (uuid del cliente) hace
 * idempotente el reintento con mala señal. Se lee y escribe con la seguridad por empresa y por la finca de la hembra.
 */
export const servicios = esquemaGanaderia.table(
  'servicios',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    hembraId: uuid().notNull(),
    fecha: date().notNull(),
    tipo: text().$type<TipoDeServicio>().notNull(),
    toroId: uuid(),
    toroExterno: text(),
    responsable: text(),
    jornadaId: uuid(),
    claveDeCaptura: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...colgandoDeLaHembra('servicios', 'hembraId', t),
    foreignKey({
      name: 'servicios_toro_fk',
      columns: [t.toroId, t.empresaId],
      foreignColumns: [animales.id, animales.empresaId],
    }),
    foreignKey({
      name: 'servicios_jornada_fk',
      columns: [t.jornadaId, t.empresaId],
      foreignColumns: [jornadas.id, jornadas.empresaId],
    }),
    unique('servicios_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('servicios_clave_de_captura_unica')
      .on(t.empresaId, t.claveDeCaptura)
      .where(sql`${t.claveDeCaptura} is not null`),
    index('servicios_hembra_idx').on(t.hembraId, t.fecha.desc()),
    index('servicios_jornada_idx')
      .on(t.jornadaId)
      .where(sql`${t.jornadaId} is not null`),
    ...reglasDeServicio(t),
  ],
);

/**
 * El diagnóstico de preñez de una hembra (`diseno-ganaderia.md` §5.12). Una preñada lleva sus días de gestación (0–300)
 * y la fecha probable de parto, calculada y guardada con la gestación de su especie.
 */
export const diagnosticos = esquemaGanaderia.table(
  'diagnosticos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    hembraId: uuid().notNull(),
    fecha: date().notNull(),
    metodo: text().$type<MetodoDeDiagnostico>().notNull(),
    resultado: text().$type<ResultadoDeDiagnostico>().notNull(),
    diasDeGestacion: integer(),
    fechaProbableDeParto: date(),
    servicioId: uuid(),
    jornadaId: uuid(),
    claveDeCaptura: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...colgandoDeLaHembra('diagnosticos', 'hembraId', t),
    foreignKey({
      name: 'diagnosticos_servicio_fk',
      columns: [t.servicioId, t.empresaId],
      foreignColumns: [servicios.id, servicios.empresaId],
    }),
    foreignKey({
      name: 'diagnosticos_jornada_fk',
      columns: [t.jornadaId, t.empresaId],
      foreignColumns: [jornadas.id, jornadas.empresaId],
    }),
    uniqueIndex('diagnosticos_clave_de_captura_unica')
      .on(t.empresaId, t.claveDeCaptura)
      .where(sql`${t.claveDeCaptura} is not null`),
    index('diagnosticos_hembra_idx').on(t.hembraId, t.fecha.desc()),
    index('diagnosticos_jornada_idx')
      .on(t.jornadaId)
      .where(sql`${t.jornadaId} is not null`),
    ...reglasDeDiagnostico(t),
  ],
);
