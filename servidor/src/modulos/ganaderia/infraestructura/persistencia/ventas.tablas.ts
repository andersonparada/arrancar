import {
  boolean,
  char,
  date,
  index,
  integer,
  numeric,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { monedas } from '../../../core/monedas/infraestructura/persistencia/monedas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { EstadoDeRegistro, ModuloDeDocumentoDeVenta } from '../../dominio/tipos-de-salida.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { llavesDeVenta, reglasDeVenta } from './ventas.restricciones.js';

/**
 * Las ventas de ganado (`diseno-ganaderia.md` §5.16): el encabezado de las bajas por venta. El documento de venta se
 * liga después (sin llave: el módulo dueño puede estar apagado) y `documento_anulado` lo marcan las escuchas de los
 * módulos de ventas por una función `security definer`. Nunca se borra: se anula con su anulación completa.
 */
export const ventas = esquemaGanaderia.table(
  'ventas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    fecha: date().notNull(),
    localidadId: uuid().notNull(),
    clienteId: uuid().references(() => terceros.id),
    cliente: text().notNull(),
    cabezas: integer().notNull(),
    pesoTotalKg: numeric({ precision: 10, scale: 2 }),
    precioPorKg: numeric({ precision: 14, scale: 4 }),
    precioTotal: numeric({ precision: 14, scale: 2 }),
    moneda: char({ length: 3 }).references(() => monedas.codigo),
    guiaDeMovilizacion: text(),
    fechaDeLaGuia: date(),
    moduloDelDocumento: text().$type<ModuloDeDocumentoDeVenta>(),
    documentoDeVentaId: uuid(),
    /** La factura del Libro de ventas de ese documento, sin llave (el módulo puede estar apagado). */
    facturaDelDocumentoId: uuid(),
    ligadaEn: timestamp({ withTimezone: true }),
    ligadaPor: uuid(),
    documentoAnulado: boolean().default(false).notNull(),
    documentoAnuladoEn: timestamp({ withTimezone: true }),
    estado: text().$type<EstadoDeRegistro>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeVenta(t),
    ...reglasDeVenta(t),
    unique('ventas_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
    unique('ventas_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('ventas_documento_unico')
      .on(t.empresaId, t.moduloDelDocumento, t.documentoDeVentaId)
      .where(sql`${t.estado} = 'vigente' and ${t.documentoDeVentaId} is not null`),
    // Una factura no respalda dos ventas, se haya ligado desde el libro o desde Ventas y cobros.
    uniqueIndex('ventas_factura_unica')
      .on(t.empresaId, t.facturaDelDocumentoId)
      .where(sql`${t.estado} = 'vigente' and ${t.facturaDelDocumentoId} is not null`),
    index('ventas_fecha_idx').on(t.empresaId, t.fecha.desc()),
    index('ventas_sin_documento_idx')
      .on(t.empresaId, t.fecha)
      .where(sql`${t.estado} = 'vigente' and (${t.documentoDeVentaId} is null or ${t.documentoAnulado})`),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
