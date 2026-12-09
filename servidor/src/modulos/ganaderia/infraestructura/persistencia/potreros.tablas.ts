import { sql } from 'drizzle-orm';
import { check, foreignKey, numeric, primaryKey, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Los datos ganaderos de una parcela de Parcelas (pasto, agua, capacidad): la «sección» que Parcelas no ofrece. La
 * llave es la parcela misma; `localidad_id` se copia para el alcance por finca y la llave compuesta impide que
 * difiera de la de la parcela. Se borra con su parcela.
 */
export const potreros = esquemaGanaderia.table(
  'potreros',
  {
    parcelaId: uuid().notNull(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    tipoDePasto: text(),
    fuenteDeAgua: text(),
    capacidadUa: numeric({ precision: 7, scale: 2 }),
    diasDeDescanso: smallint(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'potreros_pkey', columns: [t.parcelaId, t.empresaId] }),
    foreignKey({
      name: 'potreros_parcela_fk',
      columns: [t.parcelaId, t.empresaId, t.localidadId],
      foreignColumns: [parcelas.id, parcelas.empresaId, parcelas.localidadId],
    }).onDelete('cascade'),
    check('potreros_pasto_largo', textoRecortado(t.tipoDePasto, 80)),
    check('potreros_agua_largo', textoRecortado(t.fuenteDeAgua, 80)),
    check('potreros_observaciones_largo', textoRecortado(t.observaciones, 500)),
    check('potreros_capacidad_positiva', sql`${t.capacidadUa} is null or ${t.capacidadUa} > 0`),
    check('potreros_descanso_rango', sql`${t.diasDeDescanso} is null or ${t.diasDeDescanso} between 1 and 365`),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
