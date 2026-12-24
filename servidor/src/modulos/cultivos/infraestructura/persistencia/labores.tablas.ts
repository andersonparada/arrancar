import { sql } from 'drizzle-orm';
import {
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
  uniqueIndex,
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
import { tarjetasDelDia } from '../../../planilla/infraestructura/persistencia/tarjetas-del-dia.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { activos } from '../../../activos-fijos/infraestructura/persistencia/activos.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

const dinero = () => numeric({ precision: 14, scale: 2 });
const jornales = () => numeric({ precision: 8, scale: 2 });
const porcentaje = () => numeric({ precision: 5, scale: 2 });

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  anio: smallint().notNull(),
  numero: integer().notNull(),
  cicloId: uuid().notNull(),
  localidadId: uuid().notNull(),
  parcelaId: uuid(),
  fecha: date().notNull(),
  tipoDeLaborId: uuid().notNull(),
  rubroId: uuid().notNull(),
  jornales: jornales().notNull(),
  tarifa: dinero(),
  costoDeJornales: dinero().notNull(),
  bonificacionDiaria: dinero().notNull().default('0'),
  jornalesConIgss: jornales().notNull().default('0'),
  factorDePrestaciones: porcentaje().notNull().default('0'),
  factorDeCuotasPatronales: porcentaje().notNull().default('0'),
  prestaciones: dinero().notNull().default('0'),
  cuotasPatronales: dinero().notNull().default('0'),
  cargaLaboral: dinero().notNull().default('0'),
  activoFijoId: uuid(),
  horasDeMaquina: jornales(),
  areaTrabajadaM2: dinero(),
  observaciones: text(),
  estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
  fechaDeAnulacion: date(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  // Lo anotado en «El día de la cuadrilla» (`diseno-dia-de-la-cuadrilla.md` §10.2): lo paga Planilla y aquí no cuesta.
  origenDeJornales: text().$type<'cultivos' | 'planilla'>().notNull().default('cultivos'),
  laborDelDiaId: uuid(),
  unidad: text(),
  unidades: numeric({ precision: 12, scale: 2 }),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llavesDelCiclo = (t: Columnas) => [
  foreignKey({
    name: 'labores_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'labores_parcela_del_ciclo_fk',
    columns: [t.cicloId, t.parcelaId, t.empresaId],
    foreignColumns: [parcelasDeCiclos.cicloId, parcelasDeCiclos.parcelaId, parcelasDeCiclos.empresaId],
  }),
];

const reglasDelDia = (t: Columnas) => [
  check(
    'labores_jornales_en_medios',
    sql`${t.jornales} >= 0 and (${t.origenDeJornales} = 'planilla' or ${t.jornales} * 2 = trunc(${t.jornales} * 2))`,
  ),
  check(
    'labores_tarifa_de_jornales',
    sql`(${t.origenDeJornales} = 'planilla' or (${t.jornales} > 0) = (${t.tarifa} is not null)) and (${t.tarifa} is null or ${t.tarifa} >= 0)`,
  ),
  check('labores_origen_de_jornales_valido', sql`${t.origenDeJornales} in ('cultivos', 'planilla')`),
  check(
    'labores_del_dia_validas',
    sql`(${t.origenDeJornales} = 'planilla') = (${t.laborDelDiaId} is not null) and (${t.origenDeJornales} <> 'planilla' or (${t.tarifa} is null and ${t.costoDeJornales} = 0 and ${t.cargaLaboral} = 0))`,
  ),
  check('labores_unidades_validas', sql`${t.unidades} is null or ${t.unidades} >= 0`),
  foreignKey({
    name: 'labores_labor_del_dia_fk',
    columns: [t.laborDelDiaId, t.empresaId],
    foreignColumns: [tarjetasDelDia.id, tarjetasDelDia.empresaId],
  }),
  // Impide anotar dos veces la misma tarjeta y admite una labor por siembra si un lugar cruza dos.
  uniqueIndex('labores_labor_del_dia_unica')
    .on(t.laborDelDiaId, t.cicloId)
    .where(sql`${t.estado} = 'vigente'`),
];

const llavesDeCatalogos = (t: Columnas) => [
  foreignKey({
    name: 'labores_tipo_de_labor_fk',
    columns: [t.tipoDeLaborId, t.empresaId],
    foreignColumns: [tiposDeLabor.id, tiposDeLabor.empresaId],
  }),
  foreignKey({
    name: 'labores_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
  foreignKey({
    name: 'labores_activo_fijo_fk',
    columns: [t.activoFijoId, t.empresaId],
    foreignColumns: [activos.id, activos.empresaId],
  }),
];

/** §22.1: la base es la tarifa sin la bonificación; las cuotas solo cuentan los jornales de afiliados. */
const reglasDeCarga = (t: Columnas) => [
  check(
    'labores_prestaciones_calculadas',
    sql`${t.prestaciones} = round(${t.jornales} * greatest(coalesce(${t.tarifa}, 0) - ${t.bonificacionDiaria}, 0) * ${t.factorDePrestaciones} / 100, 2)`,
  ),
  check(
    'labores_cuotas_calculadas',
    sql`${t.cuotasPatronales} = round(${t.jornalesConIgss} * greatest(coalesce(${t.tarifa}, 0) - ${t.bonificacionDiaria}, 0) * ${t.factorDeCuotasPatronales} / 100, 2)`,
  ),
];

const reglasDeJornales = (t: Columnas) => [
  check('labores_costo_calculado', sql`${t.costoDeJornales} = round(${t.jornales} * coalesce(${t.tarifa}, 0), 2)`),
  check(
    'labores_bonificacion_valida',
    sql`${t.bonificacionDiaria} >= 0 and ${t.bonificacionDiaria} <= coalesce(${t.tarifa}, 0)`,
  ),
  check(
    'labores_jornales_con_igss_validos',
    sql`${t.jornalesConIgss} between 0 and ${t.jornales} and ${t.jornalesConIgss} * 2 = trunc(${t.jornalesConIgss} * 2)`,
  ),
  check(
    'labores_factores_validos',
    sql`${t.factorDePrestaciones} between 0 and 100 and ${t.factorDeCuotasPatronales} between 0 and 100`,
  ),
  check(
    'labores_carga_calculada',
    sql`${t.prestaciones} >= 0 and ${t.cuotasPatronales} >= 0 and ${t.cargaLaboral} = ${t.prestaciones} + ${t.cuotasPatronales}`,
  ),
  ...reglasDeCarga(t),
];

const reglas = (t: Columnas) => [
  check('labores_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('labores_numero_valido', sql`${t.numero} > 0`),
  ...reglasDeJornales(t),
  check(
    'labores_maquina_completa',
    sql`(${t.activoFijoId} is null) = (${t.horasDeMaquina} is null) and (${t.horasDeMaquina} is null or ${t.horasDeMaquina} > 0)`,
  ),
  check('labores_area_valida', sql`${t.areaTrabajadaM2} is null or ${t.areaTrabajadaM2} > 0`),
  check('labores_observaciones_validas', textoRecortado(t.observaciones, 300)),
  ...restriccionesDeAnulacion('labores', t, 'anulada'),
  fechaDeAnulacionPosterior('labores', t),
];

/**
 * La planilla de campo: lo que se trabajó en un ciclo y su costo de jornales con la carga laboral (`diseno-cultivos.md`
 * §5.9 y §22.1). Además de la empresa (RLS), cada usuario solo ve las de las localidades que ve. Sin `delete`: se anula.
 */
const indices = (t: Columnas) => [
  unique('labores_numero_unico').on(t.empresaId, t.anio, t.numero),
  unique('labores_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  index('labores_ciclo_fecha_idx').on(t.cicloId, t.fecha),
  index('labores_empresa_fecha_idx').on(t.empresaId, t.localidadId, t.fecha),
  index('labores_tipo_de_labor_idx').on(t.tipoDeLaborId),
  index('labores_rubro_idx').on(t.rubroId),
];

export const labores = esquemaCultivos.table('labores', columnas, (t) => [
  ...llavesDelCiclo(t),
  ...llavesDeCatalogos(t),
  ...reglas(t),
  ...reglasDelDia(t),
  ...indices(t),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
