import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  foreignKey,
  integer,
  jsonb,
  numeric,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import {
  ALCANCE_DE_LOCALIDADES,
  localidades,
} from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { EstadoDePlanilla, TipoDePlanilla } from '../../dominio/datos-de-planilla.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { indicesDePlanilla, reglasDePlanilla } from './planillas.restricciones.js';

const dinero = () => numeric({ precision: 14, scale: 2 }).notNull().default('0');

/**
 * Cada planilla de un grupo de pago y un período (`docs/modulos/diseno-planilla.md` §3.7 y §5.13): borrador, calculada,
 * aprobada, pagada o anulada. Un disparador de la base protege lo que ya se aprobó (`proteger_planilla_cerrada`).
 * Una ordinaria por grupo y período; quien aprueba no puede ser quien intervino salvo la excepción de la empresa
 * (`aprobada_por_la_misma_persona`). Los hijos (recibos, líneas, costos) se borran en cascada solo en borrador.
 */
export const planillas = esquemaPlanilla.table(
  'planillas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    anio: smallint().notNull(),
    grupoDePagoId: uuid().notNull(),
    tipo: text().$type<TipoDePlanilla>().notNull(),
    complementaA: uuid(),
    desde: date({ mode: 'string' }).notNull(),
    hasta: date({ mode: 'string' }).notNull(),
    fechaDePago: date({ mode: 'string' }).notNull(),
    fechaDeDevengo: date({ mode: 'string' }).notNull(),
    mesDeSeguridadSocial: date({ mode: 'string' }).notNull(),
    estado: text().$type<EstadoDePlanilla>().notNull().default('borrador'),
    calculadaPor: uuid().references(() => usuarios.id),
    calculadaEn: timestamp({ withTimezone: true }),
    aprobadaPor: uuid().references(() => usuarios.id),
    aprobadaEn: timestamp({ withTimezone: true }),
    motivoBajoMinimo: text(),
    motivoSinDocumento: text(),
    aprobadaPorLaMismaPersona: boolean().notNull().default(false),
    anuladaPor: uuid().references(() => usuarios.id),
    anuladaEn: timestamp({ withTimezone: true }),
    fechaDeAnulacion: date({ mode: 'string' }),
    motivoDeAnulacion: text(),
    totalDevengado: dinero(),
    totalDescuentos: dinero(),
    totalNeto: dinero(),
    totalAportes: dinero(),
    totalProvisiones: dinero(),
    localidadId: uuid(),
    /** Solo en las de Bono 14 y aguinaldo: primer día del período que pagan (PL-20). */
    periodoDePrestacion: date({ mode: 'string' }),
    /**
     * Solo en un finiquito: la huella de cada embargo que el cálculo consideró (`planilla.anotar_embargos_considerados`).
     * Al pagar se compara con la de hoy. La entidad y el DTO no la llevan.
     */
    embargosConsiderados: jsonb().$type<Record<string, string>>(),
    /**
     * Desde cuándo un cálculo de esta planilla trae los asuetos de la empresa: las que ya existían al corregirlo llevan
     * la fecha de la migración, así se sabe cuáles se calcularon sin ellos. La entidad y el DTO no lo llevan.
     */
    asuetosDeEmpresaDesde: timestamp({ withTimezone: true })
      .notNull()
      .default(sql`'-infinity'`),
    /** Cuándo se movió o quitó un asueto de la empresa que alcanzaba a la planilla ya calculada; lo llena la base. */
    asuetosDeEmpresaMovidosEn: timestamp({ withTimezone: true }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('planillas_id_empresa_unico').on(t.id, t.empresaId),
    foreignKey({
      name: 'planillas_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
    foreignKey({
      name: 'planillas_complementa_a_fk',
      columns: [t.complementaA, t.empresaId],
      foreignColumns: [t.id, t.empresaId],
    }),
    foreignKey({
      name: 'planillas_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    ...indicesDePlanilla(t),
    ...reglasDePlanilla(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
    politicaPorAlcanceOpcional(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
