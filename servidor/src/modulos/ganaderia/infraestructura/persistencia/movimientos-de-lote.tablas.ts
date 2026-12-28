import { date, integer, numeric, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { TipoDeMovimiento } from '../../dominio/movimiento-de-lote.js';
import type { EstadoDeRegistro } from '../../dominio/tipos-de-salida.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import {
  indicesDeMovimiento,
  llavesYSeguridadDeMovimiento,
  reglasDeMovimiento,
} from './movimientos-de-lote.restricciones.js';

/**
 * El libro de cabezas de los lotes que se llevan por cabezas: de él se calcula el saldo, que no se guarda. Cada línea
 * dice en qué finca estaba el lote ese día (`localidad_id`), así trasladarlo no cambia los reportes pasados. Nunca se
 * borra: se anula. Un disparador diferido impide que algún día quede negativo. Se ve y se escribe con la finca de hoy
 * del lote.
 */
export const movimientosDeLote = esquemaGanaderia.table(
  'movimientos_de_lote',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    loteId: uuid().notNull(),
    localidadId: uuid().notNull(),
    fecha: date().notNull(),
    tipo: text().$type<TipoDeMovimiento>().notNull(),
    categoria: text().notNull(),
    cabezas: integer().notNull(),
    pesoTotalKg: numeric({ precision: 10, scale: 2 }),
    compraId: uuid(),
    bajaId: uuid(),
    trasladoId: uuid(),
    partoId: uuid(),
    conteoId: uuid(),
    parId: uuid(),
    retiroDeCarneHasta: date(),
    retiroProductoId: uuid(),
    retiroDeHuevosHasta: date(),
    retiroDeHuevosProductoId: uuid(),
    detalle: text(),
    claveDeCaptura: uuid(),
    renglon: smallint().default(1).notNull(),
    estado: text().$type<EstadoDeRegistro>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llavesYSeguridadDeMovimiento(t), ...indicesDeMovimiento(t), ...reglasDeMovimiento(t)],
);
