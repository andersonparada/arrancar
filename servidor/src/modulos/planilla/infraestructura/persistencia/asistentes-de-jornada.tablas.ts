import { boolean, numeric, text, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { FormaDePagoDelAsistente } from '../../dominio/cuadrillas/datos-de-jornada.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { reglasDeAsistente } from './asistentes-de-jornada.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Quién hizo qué en cada reparto de una jornada (§39.5). Volver a repartir no borra: deja las filas anteriores con
 * `vigente = false`, porque quién puso a quién es lo que se revisa si aparece un trabajador que no existe (S1).
 */
export const asistentesDeJornada = esquemaPlanilla.table(
  'asistentes_de_jornada',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    jornadaId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    trabajadorId: uuid().notNull(),
    jornales: numeric({ precision: 4, scale: 2 }).notNull(),
    unidades: numeric({ precision: 10, scale: 2 }),
    sePagaPor: text().$type<FormaDePagoDelAsistente>().notNull(),
    altaEnElReparto: boolean().notNull().default(false),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...reglasDeAsistente(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
