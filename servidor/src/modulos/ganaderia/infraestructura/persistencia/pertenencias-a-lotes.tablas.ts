import { date, foreignKey, index, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { conVigencia } from './historial-de-animal.restricciones.js';
import { lotes } from './lotes.tablas.js';
import { traslados } from './traslados.tablas.js';

/**
 * En qué lote estuvo cada animal y entre qué fechas; la vigente se copia en `animales.lote_id`. Un animal está en un
 * solo lote a la vez (migración `--custom`: período sin traslape).
 */
export const animalesEnLotes = esquemaGanaderia.table(
  'animales_en_lotes',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    animalId: uuid().notNull(),
    loteId: uuid().notNull(),
    desde: date().notNull(),
    hasta: date(),
    /** El traslado que sacó al animal del lote al cambiarlo de finca; nulo si salió por otra vía (así se anula con exactitud). */
    cerradaPorTrasladoId: uuid(),
    /** La baja que sacó al animal del lote; nulo si salió por otra vía (así al anular la baja solo se reabre lo suyo). */
    cerradaPorBajaId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...conVigencia('animales_en_lotes', t),
    foreignKey({
      name: 'animales_en_lotes_lote_fk',
      columns: [t.loteId, t.empresaId],
      foreignColumns: [lotes.id, lotes.empresaId],
    }),
    foreignKey({
      name: 'animales_en_lotes_traslado_fk',
      columns: [t.cerradaPorTrasladoId, t.empresaId],
      foreignColumns: [traslados.id, traslados.empresaId],
    }),
    index('animales_en_lotes_lote_idx').on(t.loteId, t.desde),
  ],
);
