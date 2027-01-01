import { boolean, date, foreignKey, text, timestamp, numeric, uuid } from 'drizzle-orm/pg-core';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { columnasDeMoneda } from './compartido.js';
import {
  llavesDeDocumento,
  restriccionesDeContrasena,
  restriccionesDeEstado,
  restriccionesDeImportes,
  restriccionesDeOrigen,
  unicosEIndices,
  type ClaseDeDocumento,
  type EstadoDeDocumento,
  type OrigenDeDocumento,
} from './documentos-de-cartera.restricciones.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Un documento por cobrar (§6.2 de cartera, con §12, §24.8 y §24.10): un cargo (factura, nota de débito, comprobante
 * interno de una venta de control) o un abono (nota de crédito o de abono). Nace de Libro de ventas (orden
 * `recibir_documento`), de una venta de control, de un saldo inicial o de «Clientes sin auxiliar». Los saldos no se
 * guardan: se calculan. Nunca se borra; un cargo de control regularizado queda `sustituido` por la factura que lo
 * reemplaza. Las restricciones viven en `documentos-de-cartera.restricciones.ts`.
 */
export const documentosDeCartera = esquemaCuentasPorCobrar.table(
  'documentos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaId: uuid().notNull().default(deLaTransaccion.cuenta()),
    origen: text().$type<OrigenDeDocumento>().notNull(),
    /** El documento de Libro de ventas; nulo en lo demás. */
    documentoId: uuid(),
    /** Solo existe para la llave compuesta hacia Libro de ventas. */
    destino: text().notNull().default('cuentas-por-cobrar'),
    /** La venta de control de la que nace el cargo. */
    ventaId: uuid(),
    /** La línea de devolución de la que nace lo que se cobra de un cheque rechazado. */
    devolucionDeSaldoId: uuid(),
    /** La devolución de mercadería de la que nace una rebaja interna (VCJ-14). */
    devolucionDeVentaId: uuid(),
    clase: text().$type<ClaseDeDocumento>().notNull(),
    tipo: text().notNull(),
    clienteId: uuid().notNull(),
    serie: text(),
    numero: text().notNull(),
    /** El cargo que corrige un abono o una nota de débito, por su id de aquí. */
    documentoAfectadoId: uuid(),
    fechaEmision: date().notNull(),
    /**
     * Desde qué día cuenta en los cortes si no es el de su emisión: el de su ingreso desde «Por cobrar sin cartera»
     * (origen `sin_auxiliar`) o, en la factura que volvió a cubrir comprobantes, el fin del tramo de la anterior.
     */
    ingresadoEl: date(),
    vencimiento: date(),
    total: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Solo el saldo inicial: lo que faltaba cobrar al corte. */
    saldoAlInicio: numeric({ precision: 14, scale: 2 }),
    /** Solo el saldo inicial: cómo se llama en el sistema anterior. */
    referencia: text(),
    contrasenaDelCliente: text(),
    fechaDeContrasena: date(),
    fechaProbableDePago: date(),
    ...columnasDeMoneda(),
    estado: text().$type<EstadoDeDocumento>().notNull().default('vigente'),
    /** Solo una factura que regularizó comprobantes de control: heredó su vencimiento, anterior a su emisión. */
    heredaVencimiento: boolean().notNull().default(false),
    sustituidoPorId: uuid(),
    sustituidoEl: date(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeDocumento(t),
    foreignKey({
      name: 'documentos_afectado_fk',
      columns: [t.documentoAfectadoId, t.empresaId, t.clienteId],
      foreignColumns: [t.id, t.empresaId, t.clienteId],
    }),
    foreignKey({
      name: 'documentos_sustituido_por_fk',
      columns: [t.sustituidoPorId, t.empresaId, t.clienteId],
      foreignColumns: [t.id, t.empresaId, t.clienteId],
    }),
    ...unicosEIndices(t),
    ...restriccionesDeOrigen(t),
    ...restriccionesDeImportes(t),
    ...restriccionesDeContrasena(t),
    ...restriccionesDeEstado(t),
    politicaPorEmpresa(),
  ],
);
