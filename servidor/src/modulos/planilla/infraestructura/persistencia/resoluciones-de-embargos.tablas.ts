import {
  boolean,
  date,
  index,
  numeric,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  foreignKey,
} from 'drizzle-orm/pg-core';
import { idPrimario } from '../../../core/base-datos/columnas.js';
import type { DestinoDeLoRetenido, Firmeza, TipoDeResolucion } from '../../dominio/embargos/datos-de-autorizacion.js';
import {
  autoriaObligatoria,
  columnasDelDescuento,
  llaveDelDescuento,
  politicasDelDescuento,
} from './alcance-de-descuento.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { reglasDeResolucion } from './resoluciones-de-embargos.restricciones.js';

/**
 * Lo que el juzgado comunica sobre una o varias órdenes (`docs/modulos/diseno-planilla.md` §43.3 b). `descuento_id` es
 * la orden desde cuya ficha se registró; las que nombra van en `ordenes_de_la_resolucion`. No se borra: se anula.
 */
export const resolucionesDeEmbargos = esquemaPlanilla.table(
  'resoluciones_de_embargos',
  {
    id: idPrimario(),
    ...columnasDelDescuento(),
    tipo: text().$type<TipoDeResolucion>().notNull(),
    numero: text(),
    sinNumero: boolean().notNull().default(false),
    fecha: date({ mode: 'string' }).notNull(),
    recibidaEl: date({ mode: 'string' }).notNull(),
    recibidaPor: text().notNull(),
    dejaDeRetenerDesde: date({ mode: 'string' }),
    destinoDeLoRetenido: text().$type<DestinoDeLoRetenido>(),
    firmeza: text().$type<Firmeza>(),
    montoAlcanzado: numeric({ precision: 14, scale: 2 }),
    notas: text(),
    anuladaEn: timestamp({ withTimezone: true }),
    motivoDeAnulacion: text(),
    ...autoriaObligatoria(),
  },
  (t) => [
    unique('resoluciones_de_embargos_id_empresa_unico').on(t.id, t.empresaId),
    llaveDelDescuento('resoluciones_descuento_fk', t),
    index('resoluciones_descuento_idx').on(t.descuentoId),
    ...reglasDeResolucion(t),
    ...politicasDelDescuento(),
  ],
);

/** Qué órdenes nombra el juez en una resolución. Solo se agregan en la transacción que crea la resolución. */
export const ordenesDeLaResolucion = esquemaPlanilla.table(
  'ordenes_de_la_resolucion',
  {
    id: idPrimario(),
    ...columnasDelDescuento(),
    resolucionId: uuid().notNull(),
    favorecida: boolean().notNull(),
    ...autoriaObligatoria(),
  },
  (t) => [
    foreignKey({
      name: 'ordenes_de_la_resolucion_resolucion_fk',
      columns: [t.resolucionId, t.empresaId],
      foreignColumns: [resolucionesDeEmbargos.id, resolucionesDeEmbargos.empresaId],
    }),
    llaveDelDescuento('ordenes_de_la_resolucion_descuento_fk', t),
    uniqueIndex('ordenes_de_la_resolucion_unica').on(t.resolucionId, t.descuentoId),
    index('ordenes_de_la_resolucion_descuento_idx').on(t.descuentoId),
    ...politicasDelDescuento(),
  ],
);
