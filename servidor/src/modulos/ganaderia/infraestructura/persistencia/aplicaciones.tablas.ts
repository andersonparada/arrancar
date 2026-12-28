import { date, integer, numeric, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { EstadoDeAplicacion, ViaDeAplicacion } from '../../dominio/aplicacion-sanitaria.js';
import type { UnidadDeDosis } from '../../dominio/producto-sanitario.js';
import { indicesDeAplicacion, llavesYSeguridadDeAplicacion, reglasDeAplicacion } from './aplicaciones.restricciones.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Un producto sanitario aplicado a un animal o a cabezas de un lote, con sus retiros de leche, de carne y de huevos ya calculados (`diseno-ganaderia.md`
 * §3.7 y §5.13). `documento_de_inventario_id` no lleva llave (como el origen de Inventarios): es la salida que la
 * descargó (GAN-10). Las que descargaron inventario se anulan (la anulación se escribe completa); las demás se eliminan
 * con auditoría. Se lee y escribe con la seguridad por empresa y por la finca del animal o del lote.
 */
export const aplicaciones = esquemaGanaderia.table(
  'aplicaciones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    animalId: uuid(),
    loteId: uuid(),
    cabezas: integer(),
    fecha: date().notNull(),
    productoId: uuid().notNull(),
    motivo: text(),
    dosis: numeric({ precision: 10, scale: 3 }),
    unidadDeDosis: text().$type<UnidadDeDosis>(),
    via: text().$type<ViaDeAplicacion>(),
    aplicadoPor: text(),
    retiroDeLecheHasta: date(),
    retiroDeCarneHasta: date(),
    diasDeRetiroDeHuevos: smallint(),
    retiroDeHuevosHasta: date(),
    jornadaId: uuid(),
    claveDeCaptura: uuid(),
    documentoDeInventarioId: uuid(),
    estado: text().$type<EstadoDeAplicacion>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llavesYSeguridadDeAplicacion(t), ...indicesDeAplicacion(t), ...reglasDeAplicacion(t)],
);
