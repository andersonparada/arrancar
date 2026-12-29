import { boolean, char, date, numeric, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import type { MotivoFueraDelLibro } from '../../dominio/fuera-del-libro.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { monedas } from '../../../core/monedas/infraestructura/persistencia/monedas.tablas.js';
import {
  indicesDeDocumento,
  llavesDeDocumento,
  restriccionesDeFueraDelLibro,
  restriccionesDeMontos,
  restriccionesDeTextos,
  restriccionesDePeriodo,
  restriccionesDeTipo,
  restriccionesDeValores,
} from './documentos.restricciones.js';
import { restriccionesDeRespaldo } from './documentos.restricciones-de-respaldo.js';
import { restriccionesDeFamilia, restriccionesDeNotas } from './documentos.restricciones-de-familia.js';
import { restriccionesDeMotivo, restriccionesDeRegimen } from './documentos.restricciones-de-regimen.js';
import type { ClaseDeCargo } from '../../dominio/reglas-de-notas-de-debito.js';
import type { RegimenDeIva } from '../../dominio/datos-fiscales-de-empresa.js';
import type { TipoDeDocumento, TipoDte } from '../../dominio/tipos-de-documento.js';
import { esquemaLibroDeCompras } from './esquema.tablas.js';

/**
 * El encabezado de un documento de compra (factura, factura de pequeño contribuyente, nota de crédito o recibo),
 * con sus totales ya calculados y fijos. Sin edición: se anula o se elimina. La seguridad por empresa (RLS)
 * oculta los de otras empresas; la cuenta se usa solo para la llave foránea hacia el proveedor.
 * Las restricciones viven en `documentos.restricciones.ts`.
 */
export const documentos = esquemaLibroDeCompras.table(
  'documentos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    tipo: text().$type<TipoDeDocumento>().notNull(),
    /** Código SAT del DTE (FACT, FPEQ, FESP…); nulo si el documento no tiene FEL. */
    tipoDte: text().$type<TipoDte>(),
    proveedorId: uuid().notNull(),
    nitEmisor: text(),
    nombreEmisor: text().notNull(),
    nitReceptor: text(),
    serie: text(),
    numero: text().notNull(),
    autorizacionFel: uuid(),
    fechaEmision: date().notNull(),
    fechaRecepcion: date().notNull(),
    periodo: date().notNull(),
    muestraEnReportesSat: boolean().default(true).notNull(),
    motivoFueraDelLibro: text().$type<MotivoFueraDelLibro>(),
    motivoSinCredito: text(),
    /** Régimen de IVA de la empresa en el período del documento, copiado al registrar (no cambia después). */
    regimenIvaDeLaEmpresa: text().$type<RegimenDeIva>().notNull(),
    documentoAfectadoId: uuid(),
    /** En una factura que llegó después: el recibo que respalda (FAC-LLEGA). No crea deuda ni inventario. */
    respaldaDocumentoId: uuid(),
    /** La factura del sistema anterior que corrige una nota (esta o `documentoAfectadoId`, nunca las dos). */
    facturaAnteriorId: uuid(),
    /** Solo en la nota de débito: qué cobra (precio, intereses u otros). Los intereses no cuentan como compra. */
    claseDeCargo: text().$type<ClaseDeCargo>(),
    destino: text().$type<'cuentas-por-pagar' | 'caja-chica' | 'cuentas-por-liquidar'>().notNull(),
    procesadoEnDestinoEn: timestamp({ withTimezone: true }),
    /** Moneda de la factura; los montos fiscales de abajo siguen en quetzales al tipo de la emisión. */
    moneda: char({ length: 3 })
      .notNull()
      .default('GTQ')
      .references(() => monedas.codigo),
    tipoDeCambio: numeric({ precision: 16, scale: 8 }).notNull().default('1'),
    fechaDelTipoDeCambio: date(),
    /** El total de la factura en su moneda (en quetzales, igual a `total`). */
    totalEnMoneda: numeric({ precision: 14, scale: 2 }).notNull(),
    total: numeric({ precision: 14, scale: 2 }).notNull(),
    base: numeric({ precision: 14, scale: 2 }).notNull(),
    iva: numeric({ precision: 14, scale: 2 }).notNull(),
    ivaNoAcreditable: numeric({ precision: 14, scale: 2 }).notNull(),
    idp: numeric({ precision: 14, scale: 2 }).notNull(),
    exento: numeric({ precision: 14, scale: 2 }).notNull(),
    otrosImpuestos: numeric({ precision: 14, scale: 2 }).default('0').notNull(),
    observaciones: text(),
    estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    causaDeAnulacion: text().$type<'error_de_captura' | 'fel_anulada_por_el_emisor' | 'no_corresponde_a_la_empresa'>(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...restriccionesDeValores(t),
    ...restriccionesDeTextos(t),
    ...restriccionesDeMontos(t),
    ...restriccionesDePeriodo(t),
    ...restriccionesDeTipo(t),
    ...restriccionesDeFueraDelLibro(t),
    ...restriccionesDeFamilia(t),
    ...restriccionesDeNotas(t),
    ...restriccionesDeMotivo(t),
    ...restriccionesDeRegimen(t),
    ...llavesDeDocumento(t),
    ...restriccionesDeRespaldo(t),
    ...indicesDeDocumento(t),
    politicaPorEmpresa(),
  ],
);
