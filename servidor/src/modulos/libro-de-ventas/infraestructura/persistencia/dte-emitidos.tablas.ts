import { char, date, integer, jsonb, numeric, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { BorradorDelDte } from '../../dominio/bandeja/dte-emitido.js';
import type { EstadoDeDte, EstadoDeDteEnLaSat, MotivoDeBloqueo } from '../../dominio/bandeja/estado-de-dte.js';
import type { ClaseFiscal, TipoDeLinea } from '../../dominio/calculo-de-lineas.js';
import type { TipoDeIdentificacion } from '../../dominio/receptor.js';
import type { TipoDte } from '../../dominio/tipos-de-documento.js';
import {
  indicesDeDteEmitido,
  llavesDeDteEmitido,
  llavesDeLoRegistrado,
  restriccionesDelBorrador,
  restriccionesDelDte,
  restriccionesDelEstado,
} from './dte-emitidos.restricciones.js';
import { esquemaLibroDeVentas } from './esquema.tablas.js';

const monto = () => numeric({ precision: 14, scale: 2 });

/**
 * La bandeja de DTE emitidos: una fila por DTE, con sus datos tal como los dice la SAT, su estado en la SAT, su estado
 * en la bandeja y lo que el usuario completa antes de registrarlo. Nunca se borra (solo en cascada con la empresa). La
 * cuenta se usa solo para la llave foránea hacia el cliente. Las restricciones viven en `dte-emitidos.restricciones.ts`.
 */
export const dteEmitidos = esquemaLibroDeVentas.table(
  'dte_emitidos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    autorizacionFel: uuid().notNull(),
    tipoDte: text().$type<TipoDte>().notNull(),
    serie: text().notNull(),
    numero: text().notNull(),
    fechaEmision: date().notNull(),
    nitEmisor: text().notNull(),
    codigoDeEstablecimiento: integer(),
    tipoDeIdentificacion: text().$type<TipoDeIdentificacion>().notNull(),
    nitReceptor: text().notNull(),
    nombreReceptor: text().notNull(),
    total: monto().notNull(),
    iva: monto().notNull(),
    otrosImpuestos: monto().notNull().default('0'),
    otrosImpuestosDetalle: jsonb().$type<Record<string, string>>().notNull().default({}),
    moneda: char({ length: 3 }).notNull().default('GTQ'),
    filaOriginal: jsonb().$type<Record<string, string>>().notNull(),
    estadoSat: text().$type<EstadoDeDteEnLaSat>().notNull(),
    anuladoEnLaSatEl: date(),
    loteId: uuid().notNull(),
    primerLoteId: uuid().notNull(),
    estado: text().$type<EstadoDeDte>().notNull().default('pendiente'),
    documentoId: uuid(),
    motivoDeDescarte: text(),
    descartadoEn: timestamp({ withTimezone: true }),
    descartadoPor: uuid(),
    motivoDeBloqueo: text().$type<MotivoDeBloqueo>(),
    clienteId: uuid(),
    conceptoDeIngresoId: uuid(),
    tipoDeLinea: text().$type<TipoDeLinea>(),
    claseFiscal: text().$type<ClaseFiscal>(),
    destino: text().$type<NonNullable<BorradorDelDte['destino']>>(),
    documentoAfectadoId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...restriccionesDelDte(t),
    ...restriccionesDelEstado(t),
    ...restriccionesDelBorrador(t),
    ...llavesDeDteEmitido(t),
    ...llavesDeLoRegistrado(t),
    ...indicesDeDteEmitido(t),
    politicaPorEmpresa(),
  ],
);
