import { sql } from 'drizzle-orm';
import { check, index, numeric, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { DESTINOS_DEL_COSTO, type DestinoDelCosto } from '../../dominio/datos-de-puesto.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { llavesDeRepartoDeLinea } from './repartos-de-linea.llaves.js';

const DESTINOS = sql.raw(DESTINOS_DEL_COSTO.map((destino) => `'${destino}'`).join(', '));
const SIN_TARJETA = sql.raw(`'00000000-0000-0000-0000-000000000000'::uuid`);

/**
 * Lo de cada línea de un recibo que va a cada destino (`docs/modulos/diseno-dia-de-la-cuadrilla.md` §13): una fila por
 * tarjeta del día de la cuadrilla y, sin tarjeta, lo de la persona. Las filas de una línea suman la línea. Se reescribe
 * con ella. La localidad y el grupo son los del recibo (alcance, S4).
 */
export const repartosDeLinea = esquemaPlanilla.table(
  'repartos_de_linea',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    lineaId: uuid().notNull(),
    reciboId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    tarjetaId: uuid(),
    destino: text().$type<DestinoDelCosto>().notNull(),
    localidadDeDestinoId: uuid().notNull(),
    departamentoId: uuid(),
    moduloDeRubro: text().$type<'cultivos' | 'ganaderia'>(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeRepartoDeLinea(t),
    // La parte de la persona puede ser dos: la suya y la de ventas, donde va su comisión (PL-COM).
    uniqueIndex('repartos_de_linea_por_tarjeta_unico').on(
      t.lineaId,
      sql`coalesce(${t.tarjetaId}, ${SIN_TARJETA})`,
      t.destino,
    ),
    index('repartos_de_linea_recibo_idx').on(t.reciboId, t.localidadId, t.grupoDePagoId),
    index('repartos_de_linea_tarjeta_idx')
      .on(t.tarjetaId)
      .where(sql`${t.tarjetaId} is not null`),
    check('repartos_de_linea_destino_valido', sql`${t.destino} in (${DESTINOS})`),
    check(
      'repartos_de_linea_rubro_valido',
      sql`${t.moduloDeRubro} is null or ${t.moduloDeRubro} in ('cultivos', 'ganaderia')`,
    ),
    check('repartos_de_linea_monto_no_negativo', sql`${t.monto} >= 0`),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
