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
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { ALCANCE_DE_BODEGAS } from '../../../inventarios/infraestructura/persistencia/accesos-a-bodegas.tablas.js';
import { cuentas } from '../../../contabilidad/infraestructura/persistencia/cuentas.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import type { ValuacionDeCosecha } from '../../dominio/datos-de-cosecha.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  anio: smallint().notNull(),
  numero: integer().notNull(),
  cicloId: uuid().notNull(),
  localidadId: uuid().notNull(),
  /** La parcela del ciclo de donde salió, si se sabe: los rendimientos y la rentabilidad por parcela la usan. */
  parcelaId: uuid(),
  fecha: date().notNull(),
  bodegaId: uuid().notNull(),
  documentoDeInventarioId: uuid().notNull(),
  costoTotal: numeric({ precision: 14, scale: 2 }).notNull(),
  valuacion: text().$type<ValuacionDeCosecha>().notNull().default('costo'),
  cuentaDeOtrosIngresosId: uuid(),
  avisoDeCarencia: boolean().notNull().default(false),
  recibidaTrasCierre: boolean().notNull().default(false),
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

/** La parcela de la cosecha es una de las del ciclo (llave compuesta; sin parcela no se revisa). */
const llaveDeLaParcela = (t: Columnas) =>
  foreignKey({
    name: 'cosechas_parcela_del_ciclo_fk',
    columns: [t.cicloId, t.parcelaId, t.empresaId],
    foreignColumns: [parcelasDeCiclos.cicloId, parcelasDeCiclos.parcelaId, parcelasDeCiclos.empresaId],
  });

const llaves = (t: Columnas) => [
  llaveDeLaParcela(t),
  foreignKey({
    name: 'cosechas_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'cosechas_bodega_fk',
    columns: [t.bodegaId, t.empresaId],
    foreignColumns: [bodegas.id, bodegas.empresaId],
  }),
  foreignKey({
    name: 'cosechas_documento_de_inventario_fk',
    columns: [t.documentoDeInventarioId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'cosechas_cuenta_de_otros_ingresos_fk',
    columns: [t.cuentaDeOtrosIngresosId, t.empresaId],
    foreignColumns: [cuentas.id, cuentas.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('cosechas_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('cosechas_numero_valido', sql`${t.numero} > 0`),
  check('cosechas_costo_valido', sql`${t.costoTotal} >= 0`),
  check('cosechas_valuacion_valida', sql`${t.valuacion} in ('costo', 'valor_de_referencia', 'otros_ingresos')`),
  check(
    'cosechas_cuenta_de_otros_ingresos_coherente',
    sql`(${t.valuacion} = 'otros_ingresos') = (${t.cuentaDeOtrosIngresosId} is not null)`,
  ),
  check('cosechas_observaciones_validas', textoRecortado(t.observaciones, 300)),
  ...restriccionesDeAnulacion('cosechas', t, 'anulada'),
  fechaDeAnulacionPosterior('cosechas', t),
];

const indices = (t: Columnas) => [
  unique('cosechas_numero_unico').on(t.empresaId, t.anio, t.numero),
  unique('cosechas_documento_unico').on(t.documentoDeInventarioId),
  unique('cosechas_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  unique('cosechas_id_empresa_localidad_bodega_unico').on(t.id, t.empresaId, t.localidadId, t.bodegaId),
  index('cosechas_ciclo_fecha_idx').on(t.cicloId, t.fecha),
  index('cosechas_empresa_fecha_idx').on(t.empresaId, t.localidadId, t.fecha),
  index('cosechas_bodega_idx').on(t.bodegaId),
];

/**
 * Lo que entró a la bodega por la cosecha de un ciclo (`diseno-cultivos.md` §5.13). Su costo es el provisional que
 * calculó el dominio. Además de la empresa (RLS), cada usuario solo ve las de las localidades y las bodegas que ve
 * (CU-P22 = a). Sin `delete`: se anula.
 */
export const cosechas = esquemaCultivos.table('cosechas', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  ...indices(t),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  politicaPorAlcance(ALCANCE_DE_BODEGAS, 'bodega_id'),
]);
