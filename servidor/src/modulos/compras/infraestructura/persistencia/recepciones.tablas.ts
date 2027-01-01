import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { ESTADOS_DE_RECEPCION, type EstadoDeRecepcion } from '../../dominio/estados-de-recepcion.js';
import { LARGO_DE_LOS_TEXTOS, LARGO_DEL_MOTIVO } from '../../dominio/reglas-de-la-orden.js';
import { esquemaCompras } from './esquema.tablas.js';
import { lineasDeOrdenes } from './lineas.tablas.js';
import { ordenes } from './ordenes.tablas.js';

const empresaId = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

type Revisadas = Record<
  'estado' | 'anuladaPor' | 'anuladaEn' | 'motivoDeAnulacion' | 'recibio' | 'numeroDeVale' | 'observaciones',
  AnyPgColumn
>;

const revisionesDe = (t: Revisadas) => [
  check('recepciones_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_RECEPCION)})`),
  check(
    'recepciones_anulacion_completa',
    sql`(${t.estado} = 'anulada') = (${t.anuladaPor} is not null) and (${t.anuladaPor} is null) = (${t.anuladaEn} is null) and (${t.anuladaEn} is null) = (${t.motivoDeAnulacion} is null)`,
  ),
  check('recepciones_recibio_largo', textoRecortado(t.recibio, 150)),
  check('recepciones_vale_largo', textoRecortado(t.numeroDeVale, 60)),
  check('recepciones_observaciones_largo', textoRecortado(t.observaciones, LARGO_DE_LOS_TEXTOS)),
  check('recepciones_motivo_largo', textoRecortado(t.motivoDeAnulacion, LARGO_DEL_MOTIVO)),
];

/** Lo que llegó de una orden, cada vez que llega; en un servicio es la conformidad de quien lo recibió. */
export const recepciones = esquemaCompras.table(
  'recepciones',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    ordenId: uuid().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    /** Quien lo recibió, si fue otra persona. */
    recibio: text(),
    numeroDeVale: text(),
    observaciones: text(),
    /** La entrada a bodega que dejó, si algo entró. */
    documentoDeInventarioId: uuid(),
    estado: text().$type<EstadoDeRecepcion>().notNull().default('vigente'),
    anuladaPor: uuid(),
    anuladaEn: timestamp({ withTimezone: true }),
    motivoDeAnulacion: text(),
    /** Con mala señal la pantalla reintenta: la clave impide anotar dos veces. */
    claveDeIdempotencia: uuid().notNull(),
    hashDelContenido: text().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...revisionesDe(t),
    foreignKey({
      name: 'recepciones_orden_fk',
      columns: [t.ordenId, t.empresaId],
      foreignColumns: [ordenes.id, ordenes.empresaId],
    }),
    foreignKey({
      name: 'recepciones_documento_de_inventario_fk',
      columns: [t.documentoDeInventarioId, t.empresaId],
      foreignColumns: [documentos.id, documentos.empresaId],
    }),
    unique('recepciones_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('recepciones_clave_unica').on(t.empresaId, t.claveDeIdempotencia),
    index('recepciones_orden_idx').on(t.ordenId, t.empresaId),
    index('recepciones_documento_de_inventario_idx').on(t.documentoDeInventarioId, t.empresaId),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'compras.ordenes', hija: 'compras.recepciones', columna: 'orden_id' }),
  ],
);

export const lineasDeRecepciones = esquemaCompras.table(
  'lineas_de_recepciones',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    recepcionId: uuid().notNull(),
    /** La llave se revisa al confirmar: corregir la orden vuelve a escribir sus líneas con el mismo id. */
    lineaDeOrdenId: uuid().notNull(),
    cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
    cantidadRechazada: numeric({ precision: 14, scale: 4 }).notNull().default('0'),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    check('lineas_de_recepciones_cantidades', sql`${t.cantidad} > 0 and ${t.cantidadRechazada} >= 0`),
    foreignKey({
      name: 'lineas_de_recepciones_recepcion_fk',
      columns: [t.recepcionId, t.empresaId],
      foreignColumns: [recepciones.id, recepciones.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'lineas_de_recepciones_linea_de_orden_fk',
      columns: [t.lineaDeOrdenId, t.empresaId],
      foreignColumns: [lineasDeOrdenes.id, lineasDeOrdenes.empresaId],
    }),
    unique('lineas_de_recepciones_unica').on(t.recepcionId, t.lineaDeOrdenId),
    index('lineas_de_recepciones_empresa_idx').on(t.empresaId),
    index('lineas_de_recepciones_linea_idx').on(t.lineaDeOrdenId, t.empresaId),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({
      padre: 'compras.recepciones',
      hija: 'compras.lineas_de_recepciones',
      columna: 'recepcion_id',
    }),
  ],
);
