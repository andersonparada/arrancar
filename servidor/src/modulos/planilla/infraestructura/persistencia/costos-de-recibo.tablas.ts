import { sql } from 'drizzle-orm';
import { check, index, numeric, text, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { DESTINOS_DEL_COSTO, type DestinoDelCosto } from '../../dominio/datos-de-puesto.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { llavesDeCostoDeRecibo } from './costos-de-recibo.llaves.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

const DESTINOS = sql.raw(DESTINOS_DEL_COSTO.map((destino) => `'${destino}'`).join(', '));

/**
 * Cómo se reparte el costo de un recibo (`docs/modulos/diseno-planilla.md` §3.14 y §5.17): destino, localidad y
 * departamento del costo y, si sale de un día de cuadrilla, su tarjeta y los jornales (PL-11a). Es el resumen de
 * `repartos_de_linea`: una fila por tarjeta y la de la persona. La suma de `salarial` y `cargas` por recibo cuadra con su
 * devengado, aportes y provisiones (lo garantiza el dominio y su prueba). La localidad y el grupo son los del recibo
 * (alcance, S4).
 */
export const costosDeRecibo = esquemaPlanilla.table(
  'costos_de_recibo',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    reciboId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    destino: text().$type<DestinoDelCosto>().notNull(),
    localidadDeDestinoId: uuid().notNull(),
    departamentoId: uuid(),
    /** La tarjeta del día de la cuadrilla; nula en lo que es de la persona. */
    tarjetaId: uuid(),
    moduloDeRubro: text().$type<'cultivos' | 'ganaderia'>(),
    /** Las partes del día de la persona en esa tarjeta. */
    jornales: numeric({ precision: 8, scale: 2 }),
    salarial: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    cargas: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeCostoDeRecibo(t),
    index('costos_de_recibo_recibo_idx').on(t.reciboId, t.localidadId, t.grupoDePagoId),
    check('costos_de_recibo_destino_valido', sql`${t.destino} in (${DESTINOS})`),
    check(
      'costos_de_recibo_rubro_valido',
      sql`${t.moduloDeRubro} is null or ${t.moduloDeRubro} in ('cultivos', 'ganaderia')`,
    ),
    check('costos_de_recibo_montos_no_negativos', sql`${t.salarial} >= 0 and ${t.cargas} >= 0`),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
