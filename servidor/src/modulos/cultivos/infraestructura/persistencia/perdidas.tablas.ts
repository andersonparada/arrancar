import { sql } from 'drizzle-orm';
import {
  char,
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
  enSql,
  fechaDeAnulacionPosterior,
  restriccionesDeAnulacion,
  textoRecortado,
} from '../../../core/base-datos/restricciones.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import {
  CAUSAS_DE_PERDIDA,
  SOPORTES_DE_PERDIDA,
  type CausaDePerdida,
  type SoporteDePerdida,
} from '../../dominio/datos-de-perdida.js';
import { ciclos } from './ciclos.tablas.js';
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
  fecha: date().notNull(),
  causa: text().$type<CausaDePerdida>().notNull(),
  detalle: text(),
  superficieAfectadaM2: numeric({ precision: 14, scale: 2 }).notNull(),
  porcentaje: numeric({ precision: 5, scale: 2 }),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  soporte: text().$type<SoporteDePerdida>().notNull(),
  referenciaDelSoporte: text(),
  estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
  fechaDeAnulacion: date(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  /** El acta escaneada y la huella del archivo recibido (la de lo guardado está en `core.archivos.sha256`). */
  archivoId: uuid(),
  archivoSha256: char({ length: 64 }),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check('perdidas_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('perdidas_numero_valido', sql`${t.numero} > 0`),
  check('perdidas_causa_valida', sql`${t.causa} in (${enSql(CAUSAS_DE_PERDIDA)})`),
  check('perdidas_soporte_valido', sql`${t.soporte} in (${enSql(SOPORTES_DE_PERDIDA)})`),
  check('perdidas_otra_con_detalle', sql`${t.causa} <> 'otra' or ${t.detalle} is not null`),
  check('perdidas_superficie_valida', sql`${t.superficieAfectadaM2} > 0`),
  check('perdidas_porcentaje_valido', sql`${t.porcentaje} is null or ${t.porcentaje} between 0.01 and 100`),
  check('perdidas_monto_valido', sql`${t.monto} > 0`),
  check('perdidas_detalle_valido', textoRecortado(t.detalle, 300)),
  check('perdidas_referencia_valida', textoRecortado(t.referenciaDelSoporte, 120)),
  check('perdidas_acta_completa', sql`(${t.archivoId} is null) = (${t.archivoSha256} is null)`),
  ...restriccionesDeAnulacion('perdidas', t, 'anulada'),
  fechaDeAnulacionPosterior('perdidas', t),
];

/**
 * Lo que se perdió del cultivo en pie de un ciclo (`diseno-cultivos.md` §3.8 y §5.14): sale del ciclo a gasto. El
 * acta es un documento del core de este recurso (lo exige un disparador). Además de la empresa (RLS), cada usuario solo ve las de las localidades que ve. Sin `delete`: se anula.
 */
export const perdidas = esquemaCultivos.table('perdidas', columnas, (t) => [
  foreignKey({
    name: 'perdidas_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'perdidas_archivo_fk',
    columns: [t.archivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
  uniqueIndex('perdidas_archivo_unico')
    .on(t.archivoId)
    .where(sql`${t.archivoId} is not null`),
  ...reglas(t),
  unique('perdidas_numero_unico').on(t.empresaId, t.anio, t.numero),
  unique('perdidas_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  index('perdidas_ciclo_fecha_idx').on(t.cicloId, t.fecha),
  index('perdidas_empresa_fecha_idx').on(t.empresaId, t.localidadId, t.fecha),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
