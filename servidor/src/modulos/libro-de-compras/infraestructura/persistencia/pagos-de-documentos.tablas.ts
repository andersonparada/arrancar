import { boolean, date, numeric, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type {
  FormaGuardada,
  MedioDelTercero,
  SentidoDelPago,
  TratoDeLaRetencion,
} from '../../dominio/pago-de-documento.js';
import { esquemaLibroDeCompras } from './esquema.tablas.js';
import { restriccionesDePagos } from './pagos-de-documentos.restricciones.js';

/**
 * Los pagos y devoluciones de las compras ya pagadas (LC-DP). Nunca se borran: se anulan. El saldo del documento no se
 * guarda, se calcula (`compras-con-saldo.sql.ts`).
 */
export const pagosDeDocumentos = esquemaLibroDeCompras.table(
  'pagos_de_documentos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    documentoId: uuid().notNull(),
    notaId: uuid(),
    sentido: text().$type<SentidoDelPago>().notNull(),
    forma: text().$type<FormaGuardada>().notNull(),
    fecha: date().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    retencionNoPracticada: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    tratoDeLaRetencion: text().$type<TratoDeLaRetencion>(),
    movimientoBancarioId: uuid(),
    medioDelTercero: text().$type<MedioDelTercero>(),
    conDineroGuardado: boolean().notNull().default(false),
    /** Su salida o entrada del dinero guardado la hizo el sistema (LC-DP-9); sin ella, se anotó a mano. */
    conMovimientoGuardado: boolean().notNull().default(false),
    sinBancarizar: boolean().notNull().default(false),
    observacion: text(),
    corrigeAId: uuid(),
    esAclaracion: boolean().notNull().default(false),
    estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...restriccionesDePagos(t), politicaPorEmpresa()],
);
