import { getTableColumns } from 'drizzle-orm';
import { boolean, date, integer, jsonb, numeric, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { TramoDeRelacion } from '../../dominio/calculo/finiquito/tipos.js';
import type { DatosDeLaMedicion } from '../../dominio/calculo/orden-para-medir.js';
import type { TipoDePlanilla } from '../../dominio/datos-de-planilla.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { indicesDeRecibo, reglasDeRecibo } from './recibos.restricciones.js';
import { llavesDeRecibo } from './recibos.llaves.js';

const dinero = () => numeric({ precision: 14, scale: 2 }).notNull().default('0');
const dias = () => numeric({ precision: 5, scale: 2 }).notNull().default('0');

/** Un aviso del cálculo: su código y un detalle sin montos de otros recibos. */
export interface AvisoDeRecibo {
  codigo: string;
  detalle: string | null;
  /** Con `saldo_de_deuda_sin_cubrir`: la clase del descuento (anticipo, deuda con el patrono, préstamo de tercero…). */
  clase?: string;
  /** Con `saldo_de_deuda_sin_cubrir`: por qué quedó el saldo (`limite_legal`, `sin_disponible` o `conservado_por_la_empresa`). */
  causa?: string;
  /** Con `cuota_del_mes_con_faltante`: lo que falta de la cuota del mes, en texto de dinero. */
  monto?: string;
}

/**
 * El recibo de cada trabajador en una planilla (`docs/modulos/diseno-planilla.md` §3.9 y §5.15): la foto de con qué se
 * calculó (relación, condición, afiliación al IGSS, si cotiza y si no tenía DPI), las bases y los totales. Su período y
 * su tipo se copian de la planilla: la exclusión de la migración `--custom` impide que una persona esté en dos
 * ordinarias vigentes del mismo grupo con períodos que se cruzan. Inmutable al aprobar la planilla (disparador).
 */
export const recibos = esquemaPlanilla.table(
  'recibos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    planillaId: uuid().notNull(),
    numero: integer().notNull(),
    anio: smallint().notNull(),
    trabajadorId: uuid().notNull(),
    relacionId: uuid().notNull(),
    /** Los días de cada relación que pagó, si no son solo los de `relacion_id` (ENERO-2). */
    tramosCubiertos: jsonb().$type<TramoDeRelacion[]>(),
    condicionId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    localidadId: uuid().notNull(),
    departamentoId: uuid(),
    periodoDesde: date({ mode: 'string' }).notNull(),
    periodoHasta: date({ mode: 'string' }).notNull(),
    tipoDePlanilla: text().$type<TipoDePlanilla>().notNull(),
    /** Falso cuando la planilla se anula: deja de contar para la exclusión de períodos. */
    vigente: boolean().notNull().default(true),
    afiliadoIgss: boolean().notNull(),
    /** Afiliado y con la empresa inscrita o en trámite (D22-19): la declaración del IGSS se basa en ella. */
    cotizaIgss: boolean().notNull(),
    /** El tercero no tenía DPI al calcular: suma de días pagados por año para el control de P-15. */
    sinDocumento: boolean().notNull().default(false),
    diasPagados: dias(),
    diasLaborados: dias(),
    baseSeguridadSocial: dinero(),
    baseIsr: dinero(),
    baseOrdinaria: dinero(),
    baseIndemnizacion: dinero(),
    baseVacaciones: dinero(),
    devengado: dinero(),
    /** Lo devengado en especie: cuenta en las bases y en el mínimo, no en el neto que se paga (B1). */
    especie: dinero(),
    descuentos: dinero(),
    neto: dinero(),
    aportes: dinero(),
    provisiones: dinero(),
    avisos: jsonb().$type<AvisoDeRecibo[]>().notNull().default([]),
    estadoDePago: text().$type<'pendiente' | 'pagado' | 'sin_pago'>().notNull().default('pendiente'),
    /** Con qué se midieron los embargos, para medir otra vez al pagar. Solo lo lee quien mide (§43.3 e). */
    medicionDeEmbargos: jsonb().$type<DatosDeLaMedicion>(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeRecibo(t),
    ...indicesDeRecibo(t),
    ...reglasDeRecibo(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);

/**
 * Las columnas del recibo menos las de uso interno: la medición de los embargos, que solo lee quien mide (§43.3 e), y los
 * tramos cubiertos, que lee el historial.
 */
export function columnasDelRecibo() {
  const { medicionDeEmbargos: _, tramosCubiertos: __, ...columnas } = getTableColumns(recibos);
  return columnas;
}

/** Un recibo como lo lee cualquiera que no mida. */
export type FilaDeRecibo = Omit<typeof recibos.$inferSelect, 'medicionDeEmbargos' | 'tramosCubiertos'>;
