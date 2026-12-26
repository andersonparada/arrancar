import { sql } from 'drizzle-orm';
import { boolean, date, foreignKey, index, numeric, text, time, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import type {
  AlcanceDeLoRetenido,
  AtrasosDelOficio,
  ContenidoDelOficio,
  EntregaOrdenada,
  InicioSegunElOficio,
  OrigenDeLaHora,
} from '../../dominio/embargos/datos-de-orden.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { columnasDelDescuento, llaveDelDescuento, politicasDelDescuento } from './alcance-de-descuento.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { reglasDeOrden } from './ordenes-de-embargo.restricciones.js';

/**
 * Los datos del oficio de cada embargo, una fila por orden (`docs/modulos/diseno-planilla.md` §43.3 a). Van aparte del
 * descuento para completarlos sin abrir la protección del descuento ya aplicado. La fecha que ordena sigue siendo
 * `descuentos_programados.fecha_de_notificacion`: la hora es solo prueba.
 */
export const ordenesDeEmbargo = esquemaPlanilla.table(
  'ordenes_de_embargo',
  {
    ...columnasDelDescuento(),
    descuentoId: uuid().primaryKey(),
    /** `EMB-…`: lo único que sale de Planilla (Bancos, Contabilidad). No cambia nunca. */
    referencia: text().notNull(),
    oficioNumero: text(),
    oficioSinNumero: boolean().notNull().default(false),
    oficioFecha: date({ mode: 'string' }),
    /** Nombre y puesto de quien recibió el oficio. */
    recibidaPor: text(),
    recibidaALas: time({ precision: 0 }),
    origenDeLaHora: text().$type<OrigenDeLaHora>(),
    entregaOrdenada: text().$type<EntregaOrdenada>(),
    receptorOrdenado: text(),
    cuentaDeEntrega: text(),
    /** Quién puso o cambió por última vez el beneficiario o la entrega; lo fija un disparador. */
    receptorFijadoPor: uuid(),
    /** Quién autorizó el cambio de entrega que rige hoy; nulo si la puso una sola persona. Lo fija un disparador. */
    receptorAutorizadoPor: uuid(),
    queTraeElOficio: text().$type<ContenidoDelOficio>(),
    inicioSegunElOficio: text().$type<InicioSegunElOficio>(),
    /** Desde cuándo rige según el oficio, no la primera planilla en que se descuenta. */
    rigeDesde: date({ mode: 'string' }),
    traeAtrasos: text().$type<AtrasosDelOficio>(),
    montoDeAtrasos: numeric({ precision: 14, scale: 2 }),
    alcanzaLoRetenido: text().$type<AlcanceDeLoRetenido>(),
    /** Orden anterior a PL-EMB: retiene, pero no se paga hasta completarla. */
    porCompletar: boolean().notNull().default(false),
    /** La primera orden de la cadena, si esta continúa a otra (reducción, aclaración o reemplazo). No cambia. */
    ordenOriginalId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('ordenes_de_embargo_referencia_unica').on(t.empresaId, t.referencia),
    llaveDelDescuento('ordenes_de_embargo_descuento_fk', t).onDelete('cascade'),
    foreignKey({
      name: 'ordenes_de_embargo_original_fk',
      columns: [t.ordenOriginalId, t.empresaId],
      foreignColumns: [descuentosProgramados.id, descuentosProgramados.empresaId],
    }),
    index('ordenes_de_embargo_original_idx')
      .on(t.ordenOriginalId)
      .where(sql`${t.ordenOriginalId} is not null`),
    ...reglasDeOrden(t),
    ...politicasDelDescuento(),
  ],
);
