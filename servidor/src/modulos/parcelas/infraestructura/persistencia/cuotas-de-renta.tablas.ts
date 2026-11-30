import { date, numeric, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { EstadoDeCuota } from '../../dominio/cuota-de-renta.js';
import type { FormaDeRenta } from '../../dominio/datos-de-contrato.js';
import { llavesEIndicesDeCuota, reglasDeCuota } from './cuotas-de-renta.restricciones.js';
import { esquemaParcelas } from './esquema.tablas.js';

/**
 * El calendario de rentas de cada contrato: lo que se espera pagar o cobrar en cada fecha. Solo lleva
 * `politicaPorEmpresa()`: se lee siempre unida a su contrato, que sí filtra por localidad (así el alcance también
 * protege los montos), y se escribe después de cargar el contrato. No se borran, salvo con su contrato.
 */
export const cuotasDeRenta = esquemaParcelas.table(
  'cuotas_de_renta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    contratoId: uuid().notNull(),
    /** 1…n dentro del contrato. */
    numero: smallint().notNull(),
    vencimiento: date({ mode: 'string' }).notNull(),
    /** Lo que cubre la cuota, para el devengo lineal de Contabilidad en las cuotas fijas. */
    periodoDesde: date({ mode: 'string' }).notNull(),
    periodoHasta: date({ mode: 'string' }).notNull(),
    /** Lo pactado al generarse la cuota. */
    formaDeRenta: text().$type<FormaDeRenta>().notNull(),
    porcentajeDeCosecha: numeric({ precision: 5, scale: 2 }),
    monto: numeric({ precision: 14, scale: 2 }),
    /** La moneda, el producto y la unidad que pactaba el contrato al generarse la cuota: no cambian si luego se edita. */
    moneda: text(),
    producto: text(),
    unidadDeEspecie: text(),
    /** Especie por cantidad; en la renta en porcentaje de la cosecha, nula. */
    cantidad: numeric({ precision: 14, scale: 3 }),
    estado: text().$type<EstadoDeCuota>().notNull().default('pendiente'),
    referencia: text(),
    marcadaEn: timestamp({ withTimezone: true }),
    marcadaPor: uuid(),
    motivoDeOmision: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llavesEIndicesDeCuota(t), ...reglasDeCuota(t), politicaPorEmpresa()],
);
