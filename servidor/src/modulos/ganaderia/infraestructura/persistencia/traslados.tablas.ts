import { date, index, integer, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { politicasDeDosLocalidades } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import type { ClaseDeTraslado, EstadoDeTraslado } from '../../dominio/traslado.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { llavesDeTraslado, reglasDeTraslado } from './traslados.restricciones.js';

/**
 * Cada movimiento de animales de finca o de potrero. Se lee con el alcance de cualquiera de las dos fincas y se
 * escribe solo con el de las dos (`politicasDeDosLocalidades`): quien solo tiene el origen no puede trasladar ni
 * anular hacia una finca ajena. La anulación se escribe completa (quién, cuándo y por qué).
 */
export const traslados = esquemaGanaderia.table(
  'traslados',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    fecha: date().notNull(),
    localidadDeOrigenId: uuid().notNull(),
    localidadDeDestinoId: uuid().notNull(),
    parcelaDeDestinoId: uuid(),
    loteId: uuid(),
    clase: text().$type<ClaseDeTraslado>().notNull(),
    guiaDeMovilizacion: text(),
    fechaDeLaGuia: date(),
    transportista: text(),
    placa: text(),
    cabezas: integer().notNull(),
    estado: text().$type<EstadoDeTraslado>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeTraslado(t),
    unique('traslados_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
    unique('traslados_id_empresa_unico').on(t.id, t.empresaId),
    index('traslados_fecha_idx').on(t.empresaId, t.fecha.desc()),
    index('traslados_origen_idx').on(t.localidadDeOrigenId),
    index('traslados_destino_idx').on(t.localidadDeDestinoId),
    ...reglasDeTraslado(t),
    politicaPorEmpresa(),
    ...politicasDeDosLocalidades(ALCANCE_DE_LOCALIDADES, 'localidad_de_origen_id', 'localidad_de_destino_id'),
  ],
);
