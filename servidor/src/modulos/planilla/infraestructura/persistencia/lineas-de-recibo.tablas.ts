import { getTableColumns, sql } from 'drizzle-orm';
import { boolean, check, date, index, jsonb, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { Naturaleza, TipoDeConcepto } from '../../dominio/naturalezas.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { llavesDeLineaDeRecibo } from './lineas-de-recibo.llaves.js';
import { reglasDelComplemento, reglasDeLaPrestacion, reglasDeLaRetencion } from './lineas-de-recibo.restricciones.js';
import { parametrosLegales } from './parametros-legales.tablas.js';

/** De qué fuente salió lo que retuvo un embargo del finiquito, en dinero como texto con dos decimales. */
export interface RepartoPorFuenteGuardado {
  salarial: string;
  indemnizacion: string;
  aguinaldo: string;
  bono14: string;
}

const ORIGENES_DE_LINEA = ['condicion', 'novedad', 'descuento_programado', 'sistema', 'ajuste_manual'] as const;
type OrigenDeLinea = (typeof ORIGENES_DE_LINEA)[number];

const ORIGENES = sql.raw(ORIGENES_DE_LINEA.map((origen) => `'${origen}'`).join(', '));

/**
 * Cada renglón del recibo (`docs/modulos/diseno-planilla.md` §5.16): el concepto con su naturaleza y afectaciones
 * como estaban al calcular (foto), la cantidad, el valor y la base, y el monto en centavos. La localidad y el grupo
 * se copian del recibo (llave compuesta: alcance sin subconsultas, S4). Se reescriben al recalcular en borrador; el
 * disparador de la base protege las de una planilla aprobada. `descuento_programado_id` recibe su llave en PL-7.
 */
export const lineasDeRecibo = esquemaPlanilla.table(
  'lineas_de_recibo',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    reciboId: uuid().notNull(),
    conceptoId: uuid().notNull(),
    tipo: text().$type<TipoDeConcepto>().notNull(),
    naturaleza: text().$type<Naturaleza>().notNull(),
    afectaSeguridadSocial: boolean().notNull(),
    afectaIsr: boolean().notNull(),
    afectaIndemnizacion: boolean().notNull(),
    afectaAguinaldoBono14: boolean().notNull(),
    afectaVacaciones: boolean().notNull(),
    cuentaParaMinimo: boolean().notNull(),
    afectaBaseEmbargable: boolean().notNull().default(false),
    cantidad: numeric({ precision: 10, scale: 2 }),
    valor: numeric({ precision: 14, scale: 4 }),
    base: numeric({ precision: 14, scale: 2 }),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    origen: text().$type<OrigenDeLinea>().notNull(),
    novedadId: uuid(),
    /** El descuento programado que originó la línea (embargo, anticipo, préstamo…); con él se calcula el saldo. */
    descuentoProgramadoId: uuid(),
    parametroId: uuid().references(() => parametrosLegales.id),
    motivoDeAjuste: text(),
    pendienteNoDescontado: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    /** Lo que alguien fijó a mano en la línea de un descuento programado; el finiquito vuelve a pedir eso en cada recálculo (PL-8f, §3.10). */
    montoAjustado: numeric({ precision: 14, scale: 2 }),
    /** Inicio de la semana de trabajo de una línea de séptimo día o de asueto (D22-5). */
    semanaDesde: date({ mode: 'string' }),
    /** La fecha trabajada que completa; solo la llevan los dos complementos (PL-DIA §4.4). */
    fecha: date({ mode: 'string' }),
    /** De un complemento, lo que se paga porque la empresa cortó el día. */
    tiempoPerdido: numeric({ precision: 14, scale: 2 }),
    /** Primer día del período de aguinaldo (1 de diciembre) o de Bono 14 (1 de julio) que paga la línea (§23.4.4). */
    periodoDePrestacion: date({ mode: 'string' }),
    /** Solo en los embargos del finiquito: lo que tomaron de cada fuente (texto con dos decimales; PL-8f, §37.11). */
    repartoPorFuente: jsonb().$type<RepartoPorFuenteGuardado>(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    /** Solo en los embargos: lo que no se puede entregar sin que alguien lo resuelva; nulo, no se midió (§43.3 e). */
    montoEnDisputa: numeric({ precision: 14, scale: 2 }),
    /** El tercero al que se le acreditó lo retenido; el beneficiario del descuento puede cambiar después. */
    beneficiarioAcreditadoId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeLineaDeRecibo(t),
    /** Para las llaves de los pagos de retenciones, que copian la localidad y el grupo de la línea (PL-EMB). */
    unique('lineas_de_recibo_alcance_unico').on(t.id, t.localidadId, t.grupoDePagoId, t.empresaId),
    index('lineas_de_recibo_recibo_idx').on(t.reciboId, t.localidadId, t.grupoDePagoId),
    index('lineas_de_recibo_descuento_idx')
      .on(t.descuentoProgramadoId)
      .where(sql`${t.descuentoProgramadoId} is not null`),
    index('lineas_de_recibo_novedad_idx')
      .on(t.novedadId)
      .where(sql`${t.novedadId} is not null`),
    index('lineas_de_recibo_concepto_idx').on(t.conceptoId),
    check('lineas_de_recibo_origen_valido', sql`${t.origen} in (${ORIGENES})`),
    check('lineas_de_recibo_monto_no_negativo', sql`${t.monto} >= 0`),
    check(
      'lineas_de_recibo_ajuste_con_motivo',
      sql`(${t.origen} = 'ajuste_manual') = (${t.motivoDeAjuste} is not null)`,
    ),
    ...reglasDeLaPrestacion(t),
    ...reglasDelComplemento(t),
    ...reglasDeLaRetencion(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);

/** Las columnas de una línea menos lo que está en disputa, que solo lee quien mide (§43.3 e). */
export function columnasDeLaLinea() {
  const { montoEnDisputa: _, ...columnas } = getTableColumns(lineasDeRecibo);
  return columnas;
}

/** Una línea como la lee cualquiera que no mida. */
export type FilaDeLineaDeRecibo = Omit<typeof lineasDeRecibo.$inferSelect, 'montoEnDisputa'>;
