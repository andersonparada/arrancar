import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
  check,
  date,
  integer,
  jsonb,
  numeric,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { monedas } from '../../../core/monedas/infraestructura/persistencia/monedas.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import type { ClaseDeCaja } from './cajas.tablas.js';
import { columnasDeAnulacion, usuarioActual } from './compartido.js';
import type { CausaConcreta, DestinoGuardado } from '../../dominio/descarga-de-venta.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { unicos, indices } from './ventas.indices.js';
import {
  llavesDeAnulacionEInventario,
  llavesDeCaja,
  llavesDeCartera,
  llavesDeCertificacion,
  llavesDeCliente,
} from './ventas.llaves.js';
import {
  restriccionesDeAnulacionDeVenta,
  restriccionesDeCaja,
  restriccionesDeCliente,
  restriccionesDeEstadoFiscal,
  restriccionesDeImportes,
  restriccionesDeMotivo,
  restriccionesDeNumeracion,
  type ClaseDeVenta,
  type CondicionDeVenta,
  type EntregaDeVenta,
  type EstadoFiscal,
  type MotivoDeControl,
} from './ventas.restricciones.js';

/** Quien no tiene la caja directa ve solo las ventas que hizo él mismo (§24.8-M). */
const LAS_PROPIAS_EN_LA_DIRECTA = `clase_de_caja = 'directa' and vendida_por = ${usuarioActual}`;

/**
 * Lo que cuelga de una venta de la caja directa (sus pagos y retenciones) lo ve quien ve la venta, aunque lo haya
 * cobrado otra persona (§24.8-M). La subconsulta pasa por la política de `ventas`.
 */
export const seVeSiSeVeSuVenta = (tabla: 'pagos_de_venta' | 'retenciones_de_venta'): string =>
  `clase_de_caja = 'directa' and exists (select 1 from cuentas_por_cobrar.ventas v where v.id = ${tabla}.venta_id)`;

export const CLASES_DE_RECEPTOR = ['nit', 'cui', 'cf'] as const;
export type ClaseDeReceptor = (typeof CLASES_DE_RECEPTOR)[number];

const restriccionesDelReceptor = (t: Record<'claseDeReceptor' | 'nombreDelReceptor', AnyPgColumn>) => [
  check(
    'ventas_clase_de_receptor_valida',
    sql`${t.claseDeReceptor} is null or ${t.claseDeReceptor} in ('nit', 'cui', 'cf')`,
  ),
  check(
    'ventas_nombre_del_receptor_largo',
    sql`${t.nombreDelReceptor} is null or length(${t.nombreDelReceptor}) between 1 and 255`,
  ),
];

/**
 * Una venta (§9.8, §24, §25): de contado, a crédito o mixta, formal (con FEL) o de control. Nunca se borra: se anula con
 * motivo y conserva su número y su DTE. Los datos del DTE viven en `certificaciones_fel`; la venta solo apunta a ella,
 * y la base garantiza que una venta formal certificada la tenga y una pendiente no. El `cargo_id` apunta al cargo
 * de la cartera (su llave llega con las tablas de cartera). Sin turno solo en la caja directa. Cada caja ve sus ventas
 * (alcance); en la directa, cada quien las suyas.
 */
export const ventas = esquemaCuentasPorCobrar.table(
  'ventas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    claveDeIdempotencia: uuid().notNull(),
    hashDelContenido: text().notNull(),
    cajaId: uuid().notNull(),
    turnoId: uuid(),
    claseDeCaja: text().$type<ClaseDeCaja>().notNull(),
    formaId: uuid().notNull(),
    clase: text().$type<ClaseDeVenta>().notNull(),
    numeracionId: uuid(),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    numeroImpreso: text(),
    vendidaEn: timestamp({ withTimezone: true }).notNull(),
    fecha: date().notNull(),
    entrega: text().$type<EntregaDeVenta>().notNull(),
    entregadaEn: timestamp({ withTimezone: true }),
    /** El día de Guatemala en que se entregó: el de la venta, o el de la entrega si fue un pedido. */
    fechaDeEntrega: date(),
    cuentaId: uuid().notNull().default(deLaTransaccion.cuenta()),
    clienteId: uuid(),
    nombreDelCliente: text().notNull(),
    nitReceptor: text(),
    /** Los tres de abajo solo en lo que se certifica desde la venta (con certificador). */
    claseDeReceptor: text().$type<ClaseDeReceptor>(),
    nombreDelReceptor: text(),
    /** La fecha del DTE, aparte de la de la venta y de la entrega. */
    fechaDeEmision: date(),
    condicion: text().$type<CondicionDeVenta>().notNull(),
    subtotal: numeric({ precision: 14, scale: 2 }).notNull(),
    descuento: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric({ precision: 14, scale: 2 }).notNull(),
    costoAlRegistrar: numeric({ precision: 14, scale: 2 }),
    moneda: char({ length: 3 })
      .notNull()
      .default('GTQ')
      .references(() => monedas.codigo),
    tipoDeCambio: numeric({ precision: 16, scale: 8 }).notNull().default('1'),
    inscritaAlVender: boolean().notNull(),
    motivoDeControl: text().$type<MotivoDeControl>(),
    motivoDeControlTexto: text(),
    regimenIva: text(),
    regimenIsr: text(),
    fotoFiscal: jsonb().notNull(),
    estadoFiscal: text().$type<EstadoFiscal>().notNull(),
    certificacionId: uuid(),
    origenDeCertificacion: text().generatedAlwaysAs(
      sql`case clase when 'formal' then 'venta_formal' else 'venta_de_control' end`,
    ),
    medioDeCertificacion: text().generatedAlwaysAs(
      sql`case when estado_fiscal in ('certificado', 'aceptado') then 'certificador' when estado_fiscal = 'importado' then 'importacion' else 'transcripcion' end`,
    ),
    importacionId: uuid(),
    cargoId: uuid(),
    autorizacionDeAnulacionId: uuid(),
    documentoDeInventarioId: uuid(),
    vendidaPor: uuid()
      .notNull()
      .references(() => usuarios.id),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    fechaDeAnulacion: date(),
    destinoDeLaMercaderia: text().$type<DestinoGuardado>(),
    causaDelDestino: text().$type<CausaConcreta>(),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeCaja(t),
    ...llavesDeCliente(t),
    ...llavesDeCartera(t),
    ...llavesDeCertificacion(t),
    ...restriccionesDelReceptor(t),
    ...llavesDeAnulacionEInventario(t),
    ...unicos(t),
    ...indices(t),
    ...restriccionesDeCaja(t),
    ...restriccionesDeImportes(t),
    ...restriccionesDeCliente(t),
    ...restriccionesDeMotivo(t),
    ...restriccionesDeNumeracion(t),
    ...restriccionesDeEstadoFiscal(t),
    ...restriccionesDeAnulacionDeVenta(t),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', LAS_PROPIAS_EN_LA_DIRECTA),
  ],
);
