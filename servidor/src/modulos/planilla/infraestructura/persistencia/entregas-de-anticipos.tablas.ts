import { sql } from 'drizzle-orm';
import { boolean, check, index, numeric, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { FormaDeEntrega } from '../../dominio/entregas/datos-de-entrega.js';
import type { ConstanciaDeEntrega } from '../../dominio/pagos/datos-de-pago.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { llavesDeEntrega, reglasDeEntrega } from './entregas-de-anticipos.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Cada entrega de un anticipo en efectivo, con la firma o la huella de la persona (`docs/modulos/diseno-planilla.md`
 * §37.20): sin Bancos se marca al pagar; de un retiro se asigna primero y la marca el custodio. Una entrega marcada no se
 * toca; la que se quita del retiro antes de entregar deja de estar vigente.
 */
export const entregasDeAnticipos = esquemaPlanilla.table(
  'entregas_de_anticipos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    descuentoId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    forma: text().$type<FormaDeEntrega>().notNull(),
    retiroId: uuid(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** Nulo: asignado al retiro, sin entregar. */
    entregadoEn: timestamp({ withTimezone: true }),
    entregadoPor: uuid().references(() => usuarios.id),
    constancia: text().$type<ConstanciaDeEntrega>(),
    vigente: boolean().notNull().default(true),
    /** La marca de entrega que se deshizo: la fila queda sin vigencia y conserva quién entregó, cuándo y la constancia. */
    deshechaEn: timestamp({ withTimezone: true }),
    deshechaPor: uuid().references(() => usuarios.id),
    motivoDeDeshacer: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeEntrega(t),
    uniqueIndex('entregas_de_anticipos_vigente_unico')
      .on(t.descuentoId)
      .where(sql`${t.vigente}`),
    index('entregas_de_anticipos_descuento_idx').on(t.descuentoId),
    index('entregas_de_anticipos_retiro_idx')
      .on(t.retiroId)
      .where(sql`${t.retiroId} is not null`),
    index('entregas_de_anticipos_entregado_por_idx')
      .on(t.entregadoPor)
      .where(sql`${t.entregadoPor} is not null`),
    index('entregas_de_anticipos_deshecha_por_idx')
      .on(t.deshechaPor)
      .where(sql`${t.deshechaPor} is not null`),
    index('entregas_de_anticipos_fecha_idx')
      .on(t.empresaId, t.entregadoEn)
      .where(sql`${t.entregadoEn} is not null`),
    ...reglasDeEntrega(t),
    check('entregas_de_anticipos_monto_positivo', sql`${t.monto} > 0`),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
