import { sql } from 'drizzle-orm';
import { check, foreignKey, index, jsonb, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { DatosDelTramite } from '../../aplicacion/puertos/puertos-de-tramites-fel.js';
import {
  CLASES_DE_TRAMITE,
  ESTADOS_DE_TRAMITE,
  ESTADOS_DE_TRAMITE_VIVO,
  type ClaseDeTramite,
  type EstadoDeTramite,
} from '../../dominio/tramite-fel.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';
import { lista } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { ventas } from './ventas.tablas.js';

/** La caja directa no se asigna a nadie: sus trámites los ve quien ve sus ventas. */
const LOS_DE_LA_DIRECTA = `caja_id in (select c.id from cuentas_por_cobrar.cajas c where c.clase = 'directa')`;

/**
 * Lo que se le pidió al certificador sobre una venta ya facturada (§8.4 y §8.5): anularla o la nota de una devolución.
 * Guarda lo que se autorizó; la aplicación solo puede cambiar en qué va. Uno en curso por venta, y mientras tanto la
 * venta no admite cobros, devoluciones ni notas (disparador en la migración).
 */
export const tramitesFel = esquemaCuentasPorCobrar.table(
  'tramites_fel',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ventaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    claseDeCaja: text().notNull(),
    clase: text().$type<ClaseDeTramite>().notNull(),
    motivo: text().notNull(),
    datos: jsonb().$type<DatosDelTramite>().notNull(),
    /** Nula en la devolución que no pidió segunda persona. */
    autorizacionId: uuid(),
    /** Nula en la anulación extemporánea, que se pide en la Agencia Virtual. */
    solicitudId: uuid(),
    /** La nota ya certificada de una devolución que quedó por completar. */
    certificacionId: uuid(),
    estado: text().$type<EstadoDeTramite>().notNull().default('en_tramite'),
    porQueFalta: text(),
    fiscalHechoEn: timestamp({ withTimezone: true }),
    dineroHechoEn: timestamp({ withTimezone: true }),
    mercaderiaHechaEn: timestamp({ withTimezone: true }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'tramites_fel_venta_fk',
      columns: [t.ventaId, t.empresaId],
      foreignColumns: [ventas.id, ventas.empresaId],
    }),
    foreignKey({
      name: 'tramites_fel_autorizacion_fk',
      columns: [t.autorizacionId, t.empresaId],
      foreignColumns: [autorizacionesDeCaja.id, autorizacionesDeCaja.empresaId],
    }),
    foreignKey({
      name: 'tramites_fel_certificacion_fk',
      columns: [t.certificacionId, t.empresaId],
      foreignColumns: [certificacionesFel.id, certificacionesFel.empresaId],
    }),
    uniqueIndex('tramites_fel_uno_en_curso_por_venta')
      .on(t.ventaId)
      .where(sql.raw(`estado in (${ESTADOS_DE_TRAMITE_VIVO.map((estado) => `'${estado}'`).join(', ')})`)),
    index('tramites_fel_venta_idx').on(t.ventaId, t.creadoEn),
    check('tramites_fel_clase_valida', sql`${t.clase} in (${lista(CLASES_DE_TRAMITE)})`),
    check('tramites_fel_estado_valido', sql`${t.estado} in (${lista(ESTADOS_DE_TRAMITE)})`),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', LOS_DE_LA_DIRECTA),
  ],
);
