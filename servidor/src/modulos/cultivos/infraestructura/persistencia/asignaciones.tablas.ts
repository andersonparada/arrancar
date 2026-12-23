import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import {
  fechaDeAnulacionPosterior,
  restriccionesDeAnulacion,
  textoRecortado,
} from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { conceptos } from '../../../bancos/infraestructura/persistencia/conceptos.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { OrigenDeAsignacion } from '../../dominio/asignacion.js';
import { ciclos } from './ciclos.tablas.js';
import { restriccionesDeRentaEnEspecie } from './renta-de-asignaciones.restricciones.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  anio: smallint().notNull(),
  numero: integer().notNull(),
  fecha: date().notNull(),
  fechaDelOrigen: date().notNull(),
  localidadId: uuid().notNull(),
  /** Nulo = bolsa común de la localidad. */
  cicloId: uuid(),
  rubroId: uuid().notNull(),
  origen: text().$type<OrigenDeAsignacion>().notNull(),
  lineaDeDocumentoId: uuid(),
  documentoDeCompraId: uuid(),
  movimientoBancarioId: uuid(),
  /** Copia del concepto de la línea o del movimiento, para la reclasificación contable. */
  conceptoDeGastoId: uuid(),
  conceptoBancarioId: uuid(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  /** La parte de `monto` que es IVA no acreditable de la línea (se reclasifica a su cuenta, no a la del gasto). */
  ivaNoAcreditable: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  /** Solo en la renta en especie: el contrato de Parcelas, el mes devengado (día 1), la cantidad y el valor de mercado. */
  contratoId: uuid(),
  mes: date(),
  cantidad: numeric({ precision: 14, scale: 4 }),
  articuloId: uuid(),
  valorUnitario: numeric({ precision: 15, scale: 6 }),
  /** El tercero que recibe la renta (la contraparte del contrato); es de Terceros, compartido por la cuenta. */
  arrendadorTerceroId: uuid(),
  /** Solo en la renta: lo pactado al devengarla, copiado del contrato, y la unidad en que va `cantidad`. */
  formaDeRenta: text(),
  periodicidad: text(),
  porcentajeDeCosecha: numeric({ precision: 5, scale: 2 }),
  unidad: text(),
  unidadId: uuid(),
  unaVezPorCiclo: boolean().notNull().default(false),
  observaciones: text(),
  estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
  fechaDeAnulacion: date(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llavesPropias = (t: Columnas) => [
  foreignKey({
    name: 'asignaciones_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'asignaciones_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
  foreignKey({
    name: 'asignaciones_arrendador_fk',
    columns: [t.arrendadorTerceroId],
    foreignColumns: [terceros.id],
  }),
];

/** Llaves hacia el libro y Bancos (`usaTablasDe`): `no action`, así lo asignado nunca se borra por debajo. */
const llavesAlOrigen = (t: Columnas) => [
  foreignKey({
    name: 'asignaciones_linea_fk',
    columns: [t.lineaDeDocumentoId, t.documentoDeCompraId, t.empresaId],
    foreignColumns: [lineasDeDocumento.id, lineasDeDocumento.documentoId, lineasDeDocumento.empresaId],
  }),
  foreignKey({
    name: 'asignaciones_movimiento_fk',
    columns: [t.movimientoBancarioId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
  foreignKey({
    name: 'asignaciones_concepto_de_gasto_fk',
    columns: [t.conceptoDeGastoId, t.empresaId],
    foreignColumns: [conceptosDeGasto.id, conceptosDeGasto.empresaId],
  }),
  foreignKey({
    name: 'asignaciones_concepto_bancario_fk',
    columns: [t.conceptoBancarioId, t.empresaId],
    foreignColumns: [conceptos.id, conceptos.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('asignaciones_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('asignaciones_numero_valido', sql`${t.numero} > 0`),
  check('asignaciones_monto_positivo', sql`${t.monto} > 0`),
  check(
    'asignaciones_iva_no_acreditable_valido',
    sql`${t.ivaNoAcreditable} >= 0 and ${t.ivaNoAcreditable} <= ${t.monto}`,
  ),
  check(
    'asignaciones_origen_valido',
    sql`${t.origen} in ('linea_de_compra', 'movimiento_bancario', 'renta_en_especie')`,
  ),
  check(
    'asignaciones_llaves_de_su_origen',
    sql`(${t.origen} = 'linea_de_compra' and ${t.lineaDeDocumentoId} is not null and ${t.documentoDeCompraId} is not null
        and ${t.conceptoDeGastoId} is not null and ${t.movimientoBancarioId} is null and ${t.conceptoBancarioId} is null)
      or (${t.origen} = 'movimiento_bancario' and ${t.movimientoBancarioId} is not null and ${t.conceptoBancarioId} is not null
        and ${t.lineaDeDocumentoId} is null and ${t.documentoDeCompraId} is null and ${t.conceptoDeGastoId} is null)
      or (${t.origen} = 'renta_en_especie' and ${t.lineaDeDocumentoId} is null and ${t.documentoDeCompraId} is null
        and ${t.conceptoDeGastoId} is null and ${t.movimientoBancarioId} is null and ${t.conceptoBancarioId} is null)`,
  ),
  check('asignaciones_observaciones_validas', textoRecortado(t.observaciones, 300)),
  ...restriccionesDeAnulacion('asignaciones', t, 'anulada'),
  fechaDeAnulacionPosterior('asignaciones', t),
];

const indices = (t: Columnas) => [
  unique('asignaciones_numero_unico').on(t.empresaId, t.anio, t.numero),
  index('asignaciones_linea_idx')
    .on(t.lineaDeDocumentoId)
    .where(sql`${t.estado} = 'vigente' and ${t.lineaDeDocumentoId} is not null`),
  // Sin filtro por estado: así la llave foránea lo usa al eliminar un movimiento.
  index('asignaciones_movimiento_idx')
    .on(t.movimientoBancarioId)
    .where(sql`${t.movimientoBancarioId} is not null`),
  // Para los disparadores que protegen el documento y la línea, y la llave de la línea al eliminar.
  index('asignaciones_documento_idx')
    .on(t.documentoDeCompraId, t.lineaDeDocumentoId)
    .where(sql`${t.documentoDeCompraId} is not null`),
  index('asignaciones_ciclo_fecha_idx').on(t.cicloId, t.fecha),
  index('asignaciones_bolsa_idx')
    .on(t.localidadId, t.fecha)
    .where(sql`${t.cicloId} is null`),
  index('asignaciones_rubro_idx').on(t.rubroId),
  index('asignaciones_arrendador_idx')
    .on(t.arrendadorTerceroId)
    .where(sql`${t.arrendadorTerceroId} is not null`),
];

/**
 * Lo que se carga a un ciclo o a la bolsa común desde una compra o un movimiento de Bancos (`diseno-cultivos.md` §5.11).
 * Con la seguridad por empresa y por localidad (RLS). Sin `delete`: se anula, y la suma vigente por línea o movimiento
 * la controla el caso de uso con el origen bloqueado.
 */
export const asignaciones = esquemaCultivos.table('asignaciones', columnas, (t) => [
  ...llavesPropias(t),
  ...llavesAlOrigen(t),
  ...restriccionesDeRentaEnEspecie(t),
  ...reglas(t),
  ...indices(t),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
