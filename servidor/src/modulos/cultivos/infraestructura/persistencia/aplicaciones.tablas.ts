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
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { ALCANCE_DE_BODEGAS } from '../../../inventarios/infraestructura/persistencia/accesos-a-bodegas.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { labores } from './labores.tablas.js';
import { rubros } from './rubros.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  anio: smallint().notNull(),
  numero: integer().notNull(),
  cicloId: uuid().notNull(),
  localidadId: uuid().notNull(),
  laborId: uuid(),
  parcelaId: uuid(),
  fecha: date().notNull(),
  bodegaId: uuid().notNull(),
  documentoDeInventarioId: uuid().notNull(),
  rubroId: uuid().notNull(),
  costoTotal: numeric({ precision: 14, scale: 2 }).notNull(),
  aplicador: text(),
  responsableTecnico: text(),
  areaTratadaM2: numeric({ precision: 14, scale: 2 }),
  carenciaHasta: date(),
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

const llavesDelCiclo = (t: Columnas) => [
  foreignKey({
    name: 'aplicaciones_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'aplicaciones_parcela_del_ciclo_fk',
    columns: [t.cicloId, t.parcelaId, t.empresaId],
    foreignColumns: [parcelasDeCiclos.cicloId, parcelasDeCiclos.parcelaId, parcelasDeCiclos.empresaId],
  }),
  foreignKey({
    name: 'aplicaciones_labor_fk',
    columns: [t.laborId, t.empresaId, t.localidadId],
    foreignColumns: [labores.id, labores.empresaId, labores.localidadId],
  }),
];

const llavesDeOtrosModulos = (t: Columnas) => [
  foreignKey({
    name: 'aplicaciones_bodega_fk',
    columns: [t.bodegaId, t.empresaId],
    foreignColumns: [bodegas.id, bodegas.empresaId],
  }),
  foreignKey({
    name: 'aplicaciones_documento_de_inventario_fk',
    columns: [t.documentoDeInventarioId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'aplicaciones_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('aplicaciones_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('aplicaciones_numero_valido', sql`${t.numero} > 0`),
  check('aplicaciones_costo_valido', sql`${t.costoTotal} >= 0`),
  check('aplicaciones_area_valida', sql`${t.areaTratadaM2} is null or ${t.areaTratadaM2} > 0`),
  check('aplicaciones_carencia_valida', sql`${t.carenciaHasta} is null or ${t.carenciaHasta} >= ${t.fecha}`),
  check('aplicaciones_aplicador_valido', textoRecortado(t.aplicador, 120)),
  check('aplicaciones_responsable_valido', textoRecortado(t.responsableTecnico, 120)),
  check('aplicaciones_observaciones_validas', textoRecortado(t.observaciones, 300)),
  ...restriccionesDeAnulacion('aplicaciones', t, 'anulada'),
  fechaDeAnulacionPosterior('aplicaciones', t),
];

const indices = (t: Columnas) => [
  unique('aplicaciones_numero_unico').on(t.empresaId, t.anio, t.numero),
  unique('aplicaciones_documento_unico').on(t.documentoDeInventarioId),
  unique('aplicaciones_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  unique('aplicaciones_id_empresa_localidad_bodega_unico').on(t.id, t.empresaId, t.localidadId, t.bodegaId),
  index('aplicaciones_ciclo_fecha_idx').on(t.cicloId, t.fecha),
  index('aplicaciones_empresa_fecha_idx').on(t.empresaId, t.localidadId, t.fecha),
  index('aplicaciones_bodega_idx').on(t.bodegaId),
];

/**
 * Los insumos que salieron de la bodega para un ciclo (`diseno-cultivos.md` §5.10). Su costo es el que respondió
 * Inventarios; solo lo cambia la función del recálculo (S-10 d). Además de la empresa (RLS), cada usuario solo ve las
 * de las localidades que ve y las de las bodegas que ve (CU-P22 = a). Sin `delete`: se anula.
 */
export const aplicaciones = esquemaCultivos.table('aplicaciones', columnas, (t) => [
  ...llavesDelCiclo(t),
  ...llavesDeOtrosModulos(t),
  ...reglas(t),
  ...indices(t),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  politicaPorAlcance(ALCANCE_DE_BODEGAS, 'bodega_id'),
]);
