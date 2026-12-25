import { sql } from 'drizzle-orm';
import {
  boolean,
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
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { chequeras } from './chequeras.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { esquemaBancos } from './esquema.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { restriccionesDeSolicitudes } from './restricciones-de-solicitudes.js';
import { restriccionesDeTerceroDeSolicitudes } from './restricciones-de-tercero.js';
import { transferencias } from './transferencias.tablas.js';

type TipoDeSolicitud = 'cheque' | 'nota_de_debito' | 'transferencia';
type EstadoDeSolicitud = 'solicitada' | 'aprobada' | 'rechazada' | 'cancelada';

/** Los índices de la bandeja, de la lista, del acumulado por beneficiario y del aviso de la referencia pendiente. */
const indicesDeSolicitudes = (t: {
  empresaId: AnyPgColumn;
  anioDeNumero: AnyPgColumn;
  numero: AnyPgColumn;
  estado: AnyPgColumn;
  tipo: AnyPgColumn;
  fecha: AnyPgColumn;
  creadoEn: AnyPgColumn;
  resueltaEn: AnyPgColumn;
  ejecutadaEn: AnyPgColumn;
  beneficiarioParaComparar: AnyPgColumn;
}) => [
  uniqueIndex('solicitudes_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  index('solicitudes_pendientes_idx')
    .on(t.empresaId, t.creadoEn)
    .where(sql`${t.estado} = 'solicitada'`),
  index('solicitudes_lista_idx').on(t.empresaId, t.estado, t.fecha),
  index('solicitudes_beneficiario_idx')
    .on(t.empresaId, t.beneficiarioParaComparar, t.fecha)
    .where(sql`${t.estado} = 'solicitada'`),
  index('solicitudes_sin_referencia_idx')
    .on(t.empresaId, t.resueltaEn)
    .where(sql`${t.estado} = 'aprobada' and ${t.tipo} <> 'cheque' and ${t.ejecutadaEn} is null`),
];

/**
 * Lo que se pide aprobar antes de que exista: un cheque, una nota de débito o una transferencia. Nada «por aprobar»
 * vive en `movimientos`: al aprobarse se crea el movimiento y la solicitud apunta a él. No se edita: se cancela y se
 * pide otra (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §3.3).
 */
export const solicitudes = esquemaBancos.table(
  'solicitudes',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** Correlativo `bancos.solicitudes`, con `anio_de_numero` si la empresa reinicia cada año. */
    numero: integer().notNull(),
    anioDeNumero: integer().notNull().default(0),
    tipo: text().$type<TipoDeSolicitud>().notNull(),
    estado: text().$type<EstadoDeSolicitud>().notNull().default('solicitada'),
    cuentaBancariaId: uuid()
      .notNull()
      .references((): AnyPgColumn => cuentasBancarias.id),
    /** Solo la transferencia. */
    cuentaDestinoId: uuid().references((): AnyPgColumn => cuentasBancarias.id),
    /** Solo el cheque. */
    chequeraId: uuid().references((): AnyPgColumn => chequeras.id),
    /** La fecha pedida; al aprobar se usa la de la regla A-5. */
    fecha: date().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Lo que vale `monto` en quetzales al tipo de la fecha de la solicitud; el umbral de aprobación se compara en quetzales. */
    montoEnQuetzales: numeric({ precision: 14, scale: 2 }).notNull(),
    beneficiario: text(),
    /** El beneficiario normalizado por `bancos.nombre_para_comparar`, como en `movimientos`; lo calcula la base. */
    beneficiarioParaComparar: text().generatedAlwaysAs(sql`bancos.nombre_para_comparar(beneficiario)`),
    conceptoId: uuid(),
    /** De quién es el pago (CT-TER-B): pasa al cheque o a la nota al aprobarse; la transferencia no lo lleva. */
    terceroId: uuid().references(() => terceros.id),
    referencia: text(),
    observaciones: text(),
    noNegociable: boolean().notNull().default(false),
    paraAbonoEnCuenta: boolean().notNull().default(false),
    /** Cuántos aprobadores distintos pide el nivel; se congela al solicitar. */
    aprobacionesRequeridas: smallint().notNull(),
    /** La suma que decidió el nivel (monto nuevo más lo ya pedido al mismo beneficiario), para que el aprobador vea por qué. */
    acumuladoAlSolicitar: numeric({ precision: 14, scale: 2 }).notNull(),
    resueltaPor: uuid(),
    resueltaEn: timestamp({ withTimezone: true }),
    motivo: text(),
    movimientoId: uuid().references((): AnyPgColumn => movimientos.id),
    transferenciaId: uuid().references((): AnyPgColumn => transferencias.id),
    /** Cuándo y quién registró la referencia del banco (notas y transferencias aprobadas). */
    ejecutadaEn: timestamp({ withTimezone: true }),
    ejecutadaPor: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    /** Para la llave compuesta de `aprobaciones_de_solicitudes`: la aprobación es de la misma empresa. */
    unique('solicitudes_id_empresa_unico').on(t.id, t.empresaId),
    foreignKey({
      name: 'solicitudes_concepto_de_la_empresa_fk',
      columns: [t.conceptoId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
    index('solicitudes_cuenta_idx').on(t.cuentaBancariaId),
    index('solicitudes_destino_idx')
      .on(t.cuentaDestinoId)
      .where(sql`${t.cuentaDestinoId} is not null`),
    index('solicitudes_chequera_idx')
      .on(t.chequeraId)
      .where(sql`${t.chequeraId} is not null`),
    uniqueIndex('solicitudes_movimiento_unico')
      .on(t.movimientoId)
      .where(sql`${t.movimientoId} is not null`),
    uniqueIndex('solicitudes_transferencia_unica')
      .on(t.transferenciaId)
      .where(sql`${t.transferenciaId} is not null`),
    ...indicesDeSolicitudes(t),
    ...restriccionesDeSolicitudes(t),
    ...restriccionesDeTerceroDeSolicitudes(t),
    politicaPorEmpresa(),
  ],
);
