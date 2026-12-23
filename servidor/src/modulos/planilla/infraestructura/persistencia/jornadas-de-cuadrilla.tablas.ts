import { date, numeric, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { ClaseDeCuadrilla } from '../../dominio/cuadrillas/datos-de-cuadrilla.js';
import type { EstadoDeJornada, OrigenDeJornada } from '../../dominio/cuadrillas/datos-de-jornada.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { llavesDeJornada } from './jornadas-de-cuadrilla.llaves.js';
import { indicesDeJornada, reglasDeJornada } from './jornadas-de-cuadrilla.restricciones.js';

/**
 * Lo que una cuadrilla hizo un día en un lugar (§39.4). La localidad y el grupo son los suyos (dan el alcance). No se
 * edita ni se borra: se corrige con otra y se anula (disparador).
 */
export const jornadasDeCuadrilla = esquemaPlanilla.table(
  'jornadas_de_cuadrilla',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuadrillaId: uuid().notNull(),
    clase: text().$type<ClaseDeCuadrilla>().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid(),
    fecha: date({ mode: 'string' }).notNull(),
    personas: smallint().notNull(),
    jornales: numeric({ precision: 8, scale: 2 }).notNull(),
    unidades: numeric({ precision: 12, scale: 2 }),
    unidad: text(),
    conceptoDeUnidadesId: uuid(),
    tarifaDiaria: numeric({ precision: 14, scale: 2 }),
    tarifaPorUnidad: numeric({ precision: 14, scale: 4 }),
    origen: text().$type<OrigenDeJornada>().notNull().default('manual'),
    documentoDeOrigenId: uuid(),
    /** Nula: falta repartir. Es además la versión del reparto. */
    repartidaEn: timestamp({ withTimezone: true }),
    repartidaPor: uuid().references(() => usuarios.id),
    estado: text().$type<EstadoDeJornada>().notNull().default('vigente'),
    anuladaEn: timestamp({ withTimezone: true }),
    anuladaPor: uuid().references(() => usuarios.id),
    motivoDeAnulacion: text(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeJornada(t),
    ...indicesDeJornada(t),
    ...reglasDeJornada(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
