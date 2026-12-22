import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, text, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { contratos } from '../../../parcelas/infraestructura/persistencia/contratos.tablas.js';
import { cierresDeCiclo } from './cierres-de-ciclo.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cierreId: uuid().notNull(),
  cicloId: uuid().notNull(),
  localidadId: uuid().notNull(),
  contratoId: uuid().notNull(),
  articuloId: uuid().notNull(),
  rubroId: uuid().notNull(),
  /** Con signo: positiva suma renta al ciclo (faltante) y negativa la revierte (exceso). */
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  valorUnitario: numeric({ precision: 15, scale: 6 }).notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  /** La cantidad que el cierre proponía antes de que quien cierra la bajara; igual a `cantidad` si no la bajó. */
  cantidadPropuesta: numeric({ precision: 14, scale: 4 }).notNull(),
  /** Por qué quien cerró bajó el ajuste; nulo si aceptó lo propuesto. */
  motivo: text(),
  /**
   * El porcentaje de la cosecha que pagaba el contrato al cerrar: la renta se renegocia por temporada y el cierre no
   * cambia aunque el contrato sí (pista de auditoría). Nulo solo en filas anteriores a esta columna cuyo contrato ya no
   * guardaba porcentaje.
   */
  porcentaje: numeric({ precision: 5, scale: 2 }),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llavesDelCiclo = (t: Columnas) => [
  foreignKey({
    name: 'ajustes_de_renta_al_cerrar_cierre_fk',
    columns: [t.cierreId, t.empresaId],
    foreignColumns: [cierresDeCiclo.id, cierresDeCiclo.empresaId],
  }),
  foreignKey({
    name: 'ajustes_de_renta_al_cerrar_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
];

const llavesDeLaRenta = (t: Columnas) => [
  foreignKey({
    name: 'ajustes_de_renta_al_cerrar_contrato_fk',
    columns: [t.contratoId, t.empresaId, t.localidadId],
    foreignColumns: [contratos.id, contratos.empresaId, contratos.localidadId],
  }),
  foreignKey({
    name: 'ajustes_de_renta_al_cerrar_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'ajustes_de_renta_al_cerrar_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
];

const reglasDeLosNumeros = (t: Columnas) => [
  check('ajustes_de_renta_al_cerrar_cantidad_valida', sql`(${t.cantidad} = 0) = (${t.monto} = 0)`),
  check(
    'ajustes_de_renta_al_cerrar_valor_valido',
    sql`${t.valorUnitario} > 0 or (${t.valorUnitario} = 0 and ${t.cantidad} = 0)`,
  ),
  check('ajustes_de_renta_al_cerrar_monto_del_signo', sql`${t.monto} = 0 or (${t.monto} > 0) = (${t.cantidad} > 0)`),
];

const reglasDeLaBajada = (t: Columnas) => [
  check(
    'ajustes_de_renta_al_cerrar_propuesta_valida',
    sql`(${t.cantidad} = 0 and ${t.cantidadPropuesta} > 0) or ((${t.cantidadPropuesta} > 0) = (${t.cantidad} > 0) and abs(${t.cantidad}) <= abs(${t.cantidadPropuesta}))`,
  ),
  check(
    'ajustes_de_renta_al_cerrar_motivo_si_baja',
    sql`(${t.cantidad} = ${t.cantidadPropuesta}) = (${t.motivo} is null)`,
  ),
  check('ajustes_de_renta_al_cerrar_motivo_valido', textoRecortado(t.motivo, 300)),
  check(
    'ajustes_de_renta_al_cerrar_porcentaje_valido',
    sql`${t.porcentaje} is null or (${t.porcentaje} > 0 and ${t.porcentaje} <= 100)`,
  ),
];

/**
 * Lo que el cierre devengó o revirtió de renta en porcentaje para ajustarla a la cosecha real (`diseno-cultivos.md` §5.11,
 * regla 3, y la respuesta del 2026-12-15). Cada fila es de un cierre: al reabrir el cierre queda revertido y su ajuste
 * deja de contar (el auxiliar recibe la fila contraria). Solo se agrega.
 */
export const ajustesDeRentaAlCerrar = esquemaCultivos.table('ajustes_de_renta_al_cerrar', columnas, (t) => [
  ...llavesDelCiclo(t),
  ...llavesDeLaRenta(t),
  ...reglasDeLosNumeros(t),
  ...reglasDeLaBajada(t),
  unique('ajustes_de_renta_al_cerrar_uno_por_contrato').on(t.cierreId, t.contratoId),
  index('ajustes_de_renta_al_cerrar_ciclo_idx').on(t.cicloId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
