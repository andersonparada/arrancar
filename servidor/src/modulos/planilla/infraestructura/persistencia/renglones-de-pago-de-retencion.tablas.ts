import { numeric, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { idPrimario, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { autoriaObligatoria } from './alcance-de-descuento.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import {
  llavesDeRenglonDeRetencion,
  reglasDeRenglonDeRetencion,
} from './renglones-de-pago-de-retencion.restricciones.js';

/**
 * Qué líneas de recibo paga cada pago de retenciones. Solo se agregan, todos en una instrucción y en la transacción que
 * crea el pago; un renglón vale si su pago está vigente. La localidad y el grupo son los de la línea.
 */
export const renglonesDePagoDeRetencion = esquemaPlanilla.table(
  'renglones_de_pago_de_retencion',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    pagoId: uuid().notNull(),
    lineaDeReciboId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    descuentoId: uuid().notNull(),
    /** El de la línea y el del pago: la base exige que sean el mismo. */
    beneficiarioAcreditadoId: uuid().notNull(),
    /** La liberación; nula en la parte sin disputa. */
    autorizacionId: uuid(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    enDisputaAlPagar: numeric({ precision: 14, scale: 2 }).notNull(),
    ...autoriaObligatoria(),
  },
  (t) => [
    ...llavesDeRenglonDeRetencion(t),
    ...reglasDeRenglonDeRetencion(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
