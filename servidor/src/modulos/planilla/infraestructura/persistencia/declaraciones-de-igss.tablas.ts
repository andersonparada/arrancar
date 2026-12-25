import { sql } from 'drizzle-orm';
import { date, foreignKey, index, integer, numeric, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import type { EstadoDeDeclaracion } from '../../dominio/declaraciones/datos-de-declaracion.js';
import { reglasDeDeclaracion } from './declaraciones-de-igss.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

const dinero = () => numeric({ precision: 14, scale: 2 }).notNull();

/**
 * La declaración mensual del IGSS (`docs/modulos/diseno-planilla.md` §3.13 y §5.21): lo que suman los recibos que cotizan
 * de las planillas aprobadas de un mes, con el número de la planilla del IGSS y el movimiento de Bancos que la pagó.
 * Presentada o pagada, bloquea aprobar y anular las planillas de ese mes. Las cifras no se reescriben (privilegio por
 * columna); no se borra: se anula con motivo. Un mes tiene una sola declaración no anulada.
 */
export const declaracionesDeIgss = esquemaPlanilla.table(
  'declaraciones_de_igss',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** Primer día del mes que se declara. */
    mes: date({ mode: 'string' }).notNull(),
    estado: text().$type<EstadoDeDeclaracion>().notNull().default('preparada'),
    trabajadores: integer().notNull(),
    base: dinero(),
    laboral: dinero(),
    patronal: dinero(),
    irtra: dinero(),
    intecap: dinero(),
    /** Las cuatro cuotas de las planillas; lo que se paga le suma el ajuste confirmado. */
    total: dinero(),
    /** El estimado de la cuota mínima, congelado al preparar; nulo si faltaban planillas del mes (PL-IGSS-MIN). */
    ajusteEstimado: numeric({ precision: 14, scale: 2 }),
    ajusteMaximo: numeric({ precision: 14, scale: 2 }),
    /** El ajuste a la cuota mínima que dice el portal, desde que se presenta. */
    ajuste: dinero().default('0'),
    ajusteDeProduccion: dinero().default('0'),
    totalDeLaBoleta: numeric({ precision: 14, scale: 2 }),
    recargos: dinero().default('0'),
    recargosPagados: numeric({ precision: 14, scale: 2 }),
    motivoDelAjuste: text(),
    /** El número de la planilla del IGSS, escrito a mano en la fase 1. */
    numeroDePlanillaIgss: text(),
    fechaDePresentacion: date({ mode: 'string' }),
    /** La nota de débito de Bancos con la que se pagó la boleta (concepto `pago_de_cuotas_igss`). */
    pagoMovimientoId: uuid(),
    fechaDePago: date({ mode: 'string' }),
    observaciones: text(),
    fechaDeAnulacion: date({ mode: 'string' }),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'declaraciones_pago_fk',
      columns: [t.pagoMovimientoId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    unique('declaraciones_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('declaraciones_mes_unico')
      .on(t.empresaId, t.mes)
      .where(sql`${t.estado} <> 'anulada'`),
    uniqueIndex('declaraciones_pago_unico')
      .on(t.pagoMovimientoId)
      .where(sql`${t.pagoMovimientoId} is not null`),
    index('declaraciones_lista_idx').on(t.empresaId, t.mes),
    ...reglasDeDeclaracion(t),
    politicaPorEmpresa(),
  ],
);
