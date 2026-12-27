import { sql } from 'drizzle-orm';
import { check, foreignKey, index, jsonb, numeric, unique, uuid } from 'drizzle-orm/pg-core';
import { idPrimario } from '../../../core/base-datos/columnas.js';
import {
  autoriaObligatoria,
  columnasDelDescuento,
  llaveDelDescuento,
  politicasDelDescuento,
} from './alcance-de-descuento.js';
import { autorizacionesDeEmbargos } from './autorizaciones-de-embargos.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * De qué líneas de recibo sale cada devolución autorizada al trabajador (PL-EMB-2b). Cuenta mientras la autorización
 * esté solicitada o autorizada; los reintegros no suman aparte. `linea_de_recibo_id` no lleva llave: un disparador la
 * revisa, y las líneas de una planilla aprobada no se borran.
 */
export const lineasDeDevolucion = esquemaPlanilla.table(
  'lineas_de_devolucion',
  {
    id: idPrimario(),
    ...columnasDelDescuento(),
    autorizacionId: uuid().notNull(),
    lineaDeReciboId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    retenido: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Lo que la orden debía tomar de esa línea. */
    correcto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Cero hasta que se frene solo la diferencia (L4). */
    frenadoParaOtras: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    /** Lo que tomaría cada orden al rehacer el recibo, en centavos; nulo si no hizo falta medir. */
    rehecho: jsonb().$type<Record<string, number>>(),
    ...autoriaObligatoria(),
  },
  (t) => [
    unique('lineas_de_devolucion_unica').on(t.autorizacionId, t.lineaDeReciboId),
    llaveDelDescuento('lineas_de_devolucion_descuento_fk', t),
    foreignKey({
      name: 'lineas_de_devolucion_autorizacion_fk',
      columns: [t.autorizacionId, t.empresaId],
      foreignColumns: [autorizacionesDeEmbargos.id, autorizacionesDeEmbargos.empresaId],
    }),
    index('lineas_de_devolucion_linea_idx').on(t.lineaDeReciboId),
    index('lineas_de_devolucion_descuento_idx').on(t.descuentoId),
    check(
      'lineas_de_devolucion_montos',
      sql`${t.monto} > 0 and ${t.monto} <= ${t.retenido} and ${t.correcto} >= 0 and ${t.frenadoParaOtras} >= 0
        and ${t.monto} + ${t.correcto} + ${t.frenadoParaOtras} <= ${t.retenido}`,
    ),
    ...politicasDelDescuento(),
  ],
);
