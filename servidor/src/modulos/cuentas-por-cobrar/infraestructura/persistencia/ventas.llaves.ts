import { foreignKey, type ForeignKeyBuilder } from 'drizzle-orm/pg-core';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos as documentosDeInventario } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';
import { cajas } from './cajas.tablas.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { importacionesDeVentas } from './importaciones-de-ventas.tablas.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';
import { turnos } from './turnos.tablas.js';
import type { ColumnasDeVenta as T } from './ventas.restricciones.js';

export const llavesDeCaja = (t: T) => [
  foreignKey({
    name: 'ventas_turno_fk',
    columns: [t.turnoId, t.cajaId, t.empresaId],
    foreignColumns: [turnos.id, turnos.cajaId, turnos.empresaId],
  }),
  foreignKey({
    name: 'ventas_caja_fk',
    columns: [t.cajaId, t.empresaId, t.claseDeCaja],
    foreignColumns: [cajas.id, cajas.empresaId, cajas.clase],
  }),
  foreignKey({
    name: 'ventas_forma_fk',
    columns: [t.formaId, t.empresaId, t.clase],
    foreignColumns: [formasDeVenta.id, formasDeVenta.empresaId, formasDeVenta.clase],
  }),
  foreignKey({
    name: 'ventas_numeracion_fk',
    columns: [t.numeracionId, t.empresaId, t.formaId],
    foreignColumns: [numeracionesDeControl.id, numeracionesDeControl.empresaId, numeracionesDeControl.formaId],
  }),
];

export const llavesDeCliente = (t: T) => [
  foreignKey({
    name: 'ventas_cuenta_fk',
    columns: [t.empresaId, t.cuentaId],
    foreignColumns: [empresas.id, empresas.cuentaId],
  }),
  foreignKey({
    name: 'ventas_cliente_fk',
    columns: [t.clienteId, t.cuentaId],
    foreignColumns: [clientes.id, clientes.cuentaId],
  }),
];

export const llavesDeCartera = (t: T): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'ventas_cargo_fk',
    columns: [t.cargoId, t.empresaId, t.clienteId],
    foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
  }),
];

export const llavesDeCertificacion = (t: T) => [
  foreignKey({
    name: 'ventas_certificacion_fk',
    columns: [t.certificacionId, t.empresaId, t.origenDeCertificacion, t.medioDeCertificacion],
    foreignColumns: [
      certificacionesFel.id,
      certificacionesFel.empresaId,
      certificacionesFel.origen,
      certificacionesFel.medio,
    ],
  }),
];

export const llavesDeAnulacionEInventario = (t: T) => [
  foreignKey({
    name: 'ventas_importacion_fk',
    columns: [t.importacionId, t.empresaId],
    foreignColumns: [importacionesDeVentas.id, importacionesDeVentas.empresaId],
  }),
  foreignKey({
    name: 'ventas_autorizacion_de_anulacion_fk',
    columns: [t.autorizacionDeAnulacionId, t.empresaId],
    foreignColumns: [autorizacionesDeCaja.id, autorizacionesDeCaja.empresaId],
  }),
  foreignKey({
    name: 'ventas_documento_de_inventario_fk',
    columns: [t.documentoDeInventarioId, t.empresaId],
    foreignColumns: [documentosDeInventario.id, documentosDeInventario.empresaId],
  }),
];
