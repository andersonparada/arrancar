import { sql } from 'drizzle-orm';
import {
  foreignKey,
  index,
  integer,
  numeric,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { movimientos as movimientosDeBancos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { documentos as documentosDeInventario } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';
import { conceptosDeCaja, mediosDePago } from './catalogos-de-caja.tablas.js';
import { columnasDeAnulacion } from './compartido.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { devolucionesDeVenta } from './devoluciones-de-venta.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import {
  checksDeDatos,
  checksDeTipo,
  type ColumnasDeMovimiento as T,
  type ConfirmacionDeMovimiento,
  type TipoDeMovimientoDeCaja,
} from './movimientos-de-caja.restricciones.js';
import { turnos } from './turnos.tablas.js';

/** Índice de una llave opcional: solo las filas que la usan. */
const indiceParcial = (nombre: string, columna: AnyPgColumn) =>
  index(nombre)
    .on(columna)
    .where(sql`${columna} is not null`);

const llaveDelPagoDevuelto = (t: T) =>
  foreignKey({
    name: 'movimientos_de_caja_pago_de_venta_fk',
    columns: [t.pagoDeVentaId, t.cajaId, t.empresaId],
    foreignColumns: [pagosDeVenta.id, pagosDeVenta.cajaId, pagosDeVenta.empresaId],
  });

const llaveDeLaVentaDevuelta = (t: T) =>
  foreignKey({
    name: 'movimientos_de_caja_devolucion_de_venta_fk',
    columns: [t.devolucionDeVentaId, t.empresaId],
    foreignColumns: [devolucionesDeVenta.id, devolucionesDeVenta.empresaId],
  });

const llavesDeCatalogo = (t: T) => [
  foreignKey({
    name: 'movimientos_de_caja_turno_fk',
    columns: [t.turnoId, t.cajaId, t.empresaId],
    foreignColumns: [turnos.id, turnos.cajaId, turnos.empresaId],
  }),
  foreignKey({
    name: 'movimientos_de_caja_autorizacion_fk',
    columns: [t.autorizacionId, t.empresaId],
    foreignColumns: [autorizacionesDeCaja.id, autorizacionesDeCaja.empresaId],
  }),
  foreignKey({
    name: 'movimientos_de_caja_medio_fk',
    columns: [t.medioId, t.empresaId],
    foreignColumns: [mediosDePago.id, mediosDePago.empresaId],
  }),
  llaveDelPagoDevuelto(t),
  llaveDeLaVentaDevuelta(t),
  foreignKey({
    name: 'movimientos_de_caja_concepto_fk',
    columns: [t.conceptoId, t.empresaId],
    foreignColumns: [conceptosDeCaja.id, conceptosDeCaja.empresaId],
  }),
];

const llavesAOtrosModulos = (t: T) => [
  foreignKey({
    name: 'movimientos_de_caja_foto_fk',
    columns: [t.fotoArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
  foreignKey({
    name: 'movimientos_de_caja_movimiento_de_banco_fk',
    columns: [t.movimientoDeBancoId, t.empresaId],
    foreignColumns: [movimientosDeBancos.id, movimientosDeBancos.empresaId],
  }),
  foreignKey({
    name: 'movimientos_de_caja_documento_de_inventario_fk',
    columns: [t.documentoDeInventarioId, t.empresaId],
    foreignColumns: [documentosDeInventario.id, documentosDeInventario.empresaId],
  }),
];

const indicesYUnicos = (t: T) => [
  unique('movimientos_de_caja_id_empresa_unico').on(t.id, t.empresaId),
  unique('movimientos_de_caja_id_caja_empresa_tipo_unico').on(t.id, t.cajaId, t.empresaId, t.tipo),
  unique('movimientos_de_caja_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  uniqueIndex('movimientos_de_caja_idempotencia_unica')
    .on(t.empresaId, t.claveDeIdempotencia)
    .where(sql`${t.claveDeIdempotencia} is not null`),
  // Una nota de Bancos confirma a lo más un depósito de caja (VCJ-10): cierra la carrera de dos que la ligan a la vez.
  uniqueIndex('movimientos_de_caja_nota_de_bancos_unica')
    .on(t.movimientoDeBancoId)
    .where(sql`${t.movimientoDeBancoId} is not null`),
  // Un pago de venta de un turno cerrado se devuelve una sola vez.
  uniqueIndex('movimientos_de_caja_devolucion_de_pago_unica')
    .on(t.pagoDeVentaId)
    .where(sql`${t.pagoDeVentaId} is not null and ${t.estado} = 'vigente'`),
  // El dinero de un recibo de un turno cerrado no se devuelve dos veces.
  uniqueIndex('movimientos_de_caja_devolucion_de_recibo_unica')
    .on(t.movimientoRelacionadoId)
    .where(sql`${t.tipo} = 'devolucion' and ${t.estado} = 'vigente'`),
  uniqueIndex('movimientos_de_caja_devolucion_de_venta_unica')
    .on(t.devolucionDeVentaId, t.medioId)
    .where(sql`${t.devolucionDeVentaId} is not null and ${t.estado} = 'vigente'`),
  index('movimientos_de_caja_turno_tipo_idx').on(t.turnoId, t.tipo),
  index('movimientos_de_caja_creado_idx').on(t.empresaId, t.creadoEn),
  index('movimientos_de_caja_en_transito_idx')
    .on(t.empresaId, t.confirmacion, t.creadoEn)
    .where(sql`${t.confirmacion} = 'en_transito'`),
];

const indicesDeLlaves = (t: T) => [
  indiceParcial('movimientos_de_caja_medio_idx', t.medioId),
  indiceParcial('movimientos_de_caja_concepto_idx', t.conceptoId),
  indiceParcial('movimientos_de_caja_autorizacion_idx', t.autorizacionId),
  indiceParcial('movimientos_de_caja_foto_idx', t.fotoArchivoId),
  indiceParcial('movimientos_de_caja_documento_de_inventario_idx', t.documentoDeInventarioId),
  indiceParcial('movimientos_de_caja_relacionado_idx', t.movimientoRelacionadoId),
];

/**
 * Lo que entra o sale de la caja fuera de una venta (§9.7): ingresos, gastos, compras, retiros, depósitos, traslados,
 * abonos y devoluciones. El monto es positivo y el signo lo da el tipo. Depósitos y traslados quedan «en tránsito» hasta
 * que otra persona los confirma. No se borra: se anula con motivo. El cobro que nace de un abono de cartera apunta a
 * este movimiento desde `cobros` (una sola dirección, §24.8-L).
 */
export const movimientosDeCaja = esquemaCuentasPorCobrar.table(
  'movimientos_de_caja',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    turnoId: uuid().notNull(),
    cajaId: uuid().notNull(),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    tipo: text().$type<TipoDeMovimientoDeCaja>().notNull(),
    confirmacion: text().$type<ConfirmacionDeMovimiento>().notNull(),
    confirmadoPor: uuid().references(() => usuarios.id),
    confirmadoEn: timestamp({ withTimezone: true }),
    autorizacionId: uuid(),
    medioId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    conceptoId: uuid(),
    descripcion: text(),
    referencia: text(),
    fotoArchivoId: uuid(),
    movimientoDeBancoId: uuid(),
    documentoDeInventarioId: uuid(),
    movimientoRelacionadoId: uuid(),
    /** En una devolución por anular una venta: el pago de un turno ya cerrado que se devuelve. */
    pagoDeVentaId: uuid(),
    /** En el dinero que sale por devolver parte de una venta (VCJ-14). */
    devolucionDeVentaId: uuid(),
    claveDeIdempotencia: uuid(),
    /** El sha-256 de lo pedido con esa clave: un reintento con otro contenido se rechaza (§4.7). */
    hashDelContenido: text(),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeCatalogo(t),
    ...llavesAOtrosModulos(t),
    foreignKey({
      name: 'movimientos_de_caja_relacionado_fk',
      columns: [t.movimientoRelacionadoId, t.empresaId],
      foreignColumns: [t.id, t.empresaId],
    }),
    ...indicesYUnicos(t),
    ...indicesDeLlaves(t),
    ...checksDeTipo(t),
    ...checksDeDatos(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_CAJAS, 'caja_id'),
  ],
);
