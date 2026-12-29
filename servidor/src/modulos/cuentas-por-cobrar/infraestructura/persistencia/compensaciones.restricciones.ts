import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique } from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { contrasenas } from '../../../cuentas-por-pagar/infraestructura/persistencia/contrasenas.tablas.js';
import { pagos } from '../../../cuentas-por-pagar/infraestructura/persistencia/pagos.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { AVISOS_DEL_UMBRAL, TIPOS_DE_RESPALDO } from '../../dominio/compensaciones/compensacion.js';
import { cobros } from './cobros.tablas.js';
import { largo, largoOpcional, lista, restriccionesDeAnulacion, soloQuetzales, type Cols } from './compartido.js';

type T = Cols<
  | 'id'
  | 'empresaId'
  | 'cuentaId'
  | 'terceroId'
  | 'clienteId'
  | 'proveedorId'
  | 'numero'
  | 'anioDeNumero'
  | 'fecha'
  | 'monto'
  | 'moneda'
  | 'tipoDeCambio'
  | 'referenciaDelAcuerdo'
  | 'tipoDeRespaldo'
  | 'numeroDeRespaldo'
  | 'fechaDeRespaldo'
  | 'motivoDeLaFecha'
  | 'observaciones'
  | 'archivoId'
  | 'cobroId'
  | 'pagoId'
  | 'contrasenaCreadaId'
  | 'avisoDelUmbral'
  | 'claveDeIdempotencia'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'referenciaDeAnulacion'
  | 'anuladaPorErrorDeRegistro'
>;

/** La base garantiza que el cliente y el proveedor de la compensación son el mismo tercero. */
const llavesDeLasPartes = (t: T) => [
  foreignKey({
    name: 'compensaciones_cuenta_fk',
    columns: [t.empresaId, t.cuentaId],
    foreignColumns: [empresas.id, empresas.cuentaId],
  }),
  foreignKey({
    name: 'compensaciones_cliente_fk',
    columns: [t.clienteId, t.cuentaId, t.terceroId],
    foreignColumns: [clientes.id, clientes.cuentaId, clientes.terceroId],
  }),
  foreignKey({
    name: 'compensaciones_proveedor_fk',
    columns: [t.proveedorId, t.cuentaId, t.terceroId],
    foreignColumns: [proveedores.id, proveedores.cuentaId, proveedores.terceroId],
  }),
];

/** Las dos mitades, la contraseña que creó y el papel firmado. */
const llavesDeLasMitades = (t: T) => [
  foreignKey({
    name: 'compensaciones_cobro_fk',
    columns: [t.cobroId, t.empresaId, t.clienteId],
    foreignColumns: [cobros.id, cobros.empresaId, cobros.clienteId],
  }),
  foreignKey({
    name: 'compensaciones_pago_fk',
    columns: [t.pagoId, t.empresaId, t.proveedorId],
    foreignColumns: [pagos.id, pagos.empresaId, pagos.proveedorId],
  }),
  foreignKey({
    name: 'compensaciones_contrasena_fk',
    columns: [t.contrasenaCreadaId, t.empresaId, t.proveedorId],
    foreignColumns: [contrasenas.id, contrasenas.empresaId, contrasenas.proveedorId],
  }),
  foreignKey({
    name: 'compensaciones_archivo_fk',
    columns: [t.archivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
];

export const llavesDeCompensacion = (t: T) => [...llavesDeLasPartes(t), ...llavesDeLasMitades(t)];

export const indicesDeCompensacion = (t: T) => [
  unique('compensaciones_id_empresa_unico').on(t.id, t.empresaId),
  unique('compensaciones_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  unique('compensaciones_clave_unica').on(t.empresaId, t.claveDeIdempotencia),
  unique('compensaciones_cobro_unico').on(t.cobroId),
  unique('compensaciones_pago_unico').on(t.pagoId),
  index('compensaciones_fecha_idx').on(t.empresaId, t.fecha),
  index('compensaciones_cliente_idx').on(t.clienteId),
  index('compensaciones_proveedor_idx').on(t.proveedorId),
  index('compensaciones_contrasena_idx')
    .on(t.contrasenaCreadaId)
    .where(sql`${t.contrasenaCreadaId} is not null`),
  index('compensaciones_archivo_idx')
    .on(t.archivoId)
    .where(sql`${t.archivoId} is not null`),
];

const restriccionesDeRespaldo = (t: T) => [
  check('compensaciones_respaldo_valido', sql`${t.tipoDeRespaldo} in (${lista(TIPOS_DE_RESPALDO)})`),
  check(
    'compensaciones_respaldo_con_numero_y_fecha',
    sql`${t.tipoDeRespaldo} = 'liquidacion_firmada' or num_nonnulls(${t.numeroDeRespaldo}, ${t.fechaDeRespaldo}) = 2`,
  ),
  largo('compensaciones_referencia_larga', t.referenciaDelAcuerdo, 100),
  largoOpcional('compensaciones_numero_de_respaldo_largo', t.numeroDeRespaldo, 60),
  largoOpcional('compensaciones_motivo_de_la_fecha_largo', t.motivoDeLaFecha, 300),
  largoOpcional('compensaciones_observaciones_largas', t.observaciones, 500),
];

/** Anular pide lo que firmaron las dos partes, o decir que fue un error de registro que nunca se firmó. */
const restriccionesDeBaja = (t: T) => [
  check('compensaciones_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  ...restriccionesDeAnulacion('compensaciones', t, 'anulado'),
  check(
    'compensaciones_fecha_de_anulacion_coherente',
    sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null)`,
  ),
  check('compensaciones_anulacion_no_anterior', sql`${t.fechaDeAnulacion} >= ${t.fecha}`),
  check(
    'compensaciones_anulacion_con_acuerdo_o_error',
    sql`case when ${t.estado} = 'anulado' then (${t.referenciaDeAnulacion} is not null) <> ${t.anuladaPorErrorDeRegistro} else ${t.referenciaDeAnulacion} is null and not ${t.anuladaPorErrorDeRegistro} end`,
  ),
  largoOpcional('compensaciones_referencia_de_anulacion_larga', t.referenciaDeAnulacion, 100),
];

export const restriccionesDeCompensacion = (t: T) => [
  check('compensaciones_monto_positivo', sql`${t.monto} > 0`),
  check('compensaciones_numero_positivo', sql`${t.numero} > 0 and ${t.anioDeNumero} >= 0`),
  check(
    'compensaciones_aviso_valido',
    sql`${t.avisoDelUmbral} is null or ${t.avisoDelUmbral} in (${lista(AVISOS_DEL_UMBRAL)})`,
  ),
  soloQuetzales('compensaciones_solo_quetzales', t),
  ...restriccionesDeRespaldo(t),
  ...restriccionesDeBaja(t),
];
