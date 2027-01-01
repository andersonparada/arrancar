import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import type { AvisoDeCorreccion, ConfirmacionesDeCorreccion, EstadoDeCorreccion } from '../../dominio/correccion.js';
import { esquemaProduccion } from './esquema.tablas.js';
import { ordenes } from './ordenes.tablas.js';
import { productosDeOrden } from './productos.tablas.js';

const empresaId = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

const columnasDeCorreccion = {
  id: idPrimario(),
  empresaId: empresaId(),
  ordenId: uuid().notNull(),
  anio: smallint().notNull(),
  numero: integer().notNull(),
  estado: text().$type<EstadoDeCorreccion>().notNull().default('pedida'),
  motivo: text().notNull(),
  /** Cómo se comprobó el peso: obligatorio si no hay boleta. */
  comprobacion: text(),
  boletaArchivoId: uuid(),
  /** Lo que decía la configuración al aprobar. */
  boletaEraObligatoria: boolean().notNull().default(false),
  claveDeCaptura: uuid().notNull(),
  huellaDeCaptura: text().notNull(),
  /** Quién anotó el lote: aprobarle a otro la corrección del lote propio también es aprobar lo propio. */
  loteAnotadoPor: uuid().notNull(),
  fechaDeAplicacion: date({ mode: 'string' }),
  documentoDeInventarioId: uuid(),
  resueltaPor: uuid(),
  resueltaEn: timestamp({ withTimezone: true }),
  motivoDeResolucion: text(),
  aprobadaPorElDueno: boolean().notNull().default(false),
  autoaprobada: boolean().notNull().default(false),
  /** Lo que vio y confirmó quien aprobó. */
  avisos: jsonb().$type<AvisoDeCorreccion[]>(),
  confirmaciones: jsonb().$type<ConfirmacionesDeCorreccion>(),
  fechaDeAnulacion: date({ mode: 'string' }),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
  creadoPor: uuid()
    .notNull()
    .default(sql`nullif(current_setting('app.usuario_id', true), '')::uuid`),
};

type Columnas = Record<keyof typeof columnasDeCorreccion, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'correcciones_de_peso_orden_fk',
    columns: [t.ordenId, t.empresaId],
    foreignColumns: [ordenes.id, ordenes.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'correcciones_de_peso_documento_fk',
    columns: [t.documentoDeInventarioId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'correcciones_de_peso_boleta_fk',
    columns: [t.boletaArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
];

const indices = (t: Columnas) => [
  unique('correcciones_de_peso_id_empresa_unico').on(t.id, t.empresaId),
  unique('correcciones_de_peso_numero_unico').on(t.empresaId, t.anio, t.numero),
  unique('correcciones_de_peso_clave_unica').on(t.empresaId, t.claveDeCaptura),
  uniqueIndex('correcciones_de_peso_una_pedida')
    .on(t.ordenId)
    .where(sql`${t.estado} = 'pedida'`),
  uniqueIndex('correcciones_de_peso_boleta_unica')
    .on(t.boletaArchivoId)
    .where(sql`${t.boletaArchivoId} is not null`),
  index('correcciones_de_peso_orden_idx').on(t.ordenId, t.resueltaEn),
  index('correcciones_de_peso_estado_idx').on(t.empresaId, t.estado, t.fechaDeAplicacion),
  index('correcciones_de_peso_documento_idx').on(t.documentoDeInventarioId),
];

const propia = (t: Columnas) => sql`(${t.resueltaPor} = ${t.creadoPor} or ${t.resueltaPor} = ${t.loteAnotadoPor})`;
const marcada = (t: Columnas) => sql`(${t.aprobadaPorElDueno} or ${t.autoaprobada})`;

const reglas = (t: Columnas) => [
  check('correcciones_de_peso_estado', sql`${t.estado} in ('pedida', 'aprobada', 'rechazada', 'anulada')`),
  check('correcciones_de_peso_motivo', textoRecortado(t.motivo, 300)),
  check('correcciones_de_peso_comprobacion', textoRecortado(t.comprobacion, 300)),
  check('correcciones_de_peso_resolucion', textoRecortado(t.motivoDeResolucion, 300)),
  check(
    'correcciones_de_peso_aprobada_completa',
    sql`${t.estado} <> 'aprobada' or (${t.fechaDeAplicacion} is not null and ${t.documentoDeInventarioId} is not null and ${t.resueltaPor} is not null)`,
  ),
  check(
    'correcciones_de_peso_rechazada_completa',
    sql`${t.estado} <> 'rechazada' or (${t.resueltaPor} is not null and ${t.motivoDeResolucion} is not null)`,
  ),
  // Aprobar lo propio (la pidió o anotó el lote) siempre queda marcado; lo de otro, nunca.
  check(
    'correcciones_de_peso_marcas',
    sql`${t.documentoDeInventarioId} is null or coalesce(${propia(t)}, false) = ${marcada(t)}`,
  ),
  check('correcciones_de_peso_una_marca', sql`not (${t.aprobadaPorElDueno} and ${t.autoaprobada})`),
  check('correcciones_de_peso_marca_con_motivo', sql`not ${marcada(t)} or ${t.motivoDeResolucion} is not null`),
  // Anulación completa o vacía: la fecha, cuándo, quién y por qué.
  check(
    'correcciones_de_peso_anulacion',
    sql`(${t.estado} = 'anulada') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null) and (${t.anuladoPor} is not null) = (${t.fechaDeAnulacion} is not null)`,
  ),
];

/**
 * La solicitud de corregir el peso de un lote (D2). Producción la guarda; al aprobarla, Inventarios registra un solo
 * documento nuevo. Se ve y se escribe con las dos bodegas del lote.
 */
export const correccionesDePeso = esquemaProduccion.table('correcciones_de_peso', columnasDeCorreccion, (t) => [
  ...llaves(t),
  ...indices(t),
  ...reglas(t),
  politicaPorEmpresa(),
  politicaPorPadreConAlcance({ padre: 'produccion.ordenes', hija: 'correcciones_de_peso', columna: 'orden_id' }),
]);

const cantidad = () => numeric({ precision: 14, scale: 4 });
const monto = () => numeric({ precision: 14, scale: 2 });

/** Un renglón por producto del lote, también los que solo cambian de costo. */
export const productosDeCorreccion = esquemaProduccion.table(
  'productos_de_correccion',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    correccionId: uuid().notNull(),
    productoDeOrdenId: uuid().notNull(),
    /** Lo bueno, en la unidad en que se anotó el lote. */
    cantidadAnterior: cantidad().notNull(),
    cantidadCorrecta: cantidad().notNull(),
    /** En la unidad base, con signo. */
    diferenciaEnBase: numeric({ precision: 18, scale: 4 }).notNull().default('0'),
    valorDeRepartoAnterior: monto(),
    valorDeRepartoNuevo: monto(),
    costoAnterior: monto(),
    costoNuevo: monto(),
    /** El costo fijo de lo que salió (negativo) o entró (positivo). */
    costoDeLaCantidad: monto(),
    /** El movimiento de cantidad del kardex; sin llave, como en `productos_de_orden`. */
    movimientoId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'productos_de_correccion_correccion_fk',
      columns: [t.correccionId, t.empresaId],
      foreignColumns: [correccionesDePeso.id, correccionesDePeso.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'productos_de_correccion_producto_fk',
      columns: [t.productoDeOrdenId, t.empresaId],
      foreignColumns: [productosDeOrden.id, productosDeOrden.empresaId],
    }).onDelete('cascade'),
    unique('productos_de_correccion_unico').on(t.correccionId, t.productoDeOrdenId),
    index('productos_de_correccion_producto_idx').on(t.productoDeOrdenId),
    // Cero solo en el producto que ya había salido todo dañado: se anota al aprobar porque puede cambiar de costo.
    check(
      'productos_de_correccion_cantidad',
      sql`${t.cantidadCorrecta} > 0 or (${t.cantidadCorrecta} = 0 and ${t.cantidadAnterior} = 0)`,
    ),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({
      padre: 'produccion.correcciones_de_peso',
      hija: 'productos_de_correccion',
      columna: 'correccion_id',
    }),
  ],
);
