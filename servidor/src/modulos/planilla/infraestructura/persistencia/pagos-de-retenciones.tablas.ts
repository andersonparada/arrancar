import { boolean, date, integer, numeric, smallint, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import { deLaTransaccion, idPrimario, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type {
  CoincidenciaAlPagar,
  EstadoDePagoDeRetencion,
  FormaDePagoDeRetencion,
  SeparacionDelPago,
} from '../../dominio/embargos/datos-de-pago-de-retencion.js';
import type { EntregaVista } from '../../dominio/embargos/datos-de-autorizacion.js';
import { autoriaObligatoria } from './alcance-de-descuento.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { llavesDePagoDeRetencion, reglasDePagoDeRetencion } from './pagos-de-retenciones.restricciones.js';

/**
 * Lo que sale de la empresa a un tercero de lo retenido en las planillas (`docs/modulos/diseno-planilla.md` §43.16). No
 * se borra: se anula. La localidad y el grupo, solo en un pago de embargo, que es de una sola persona.
 */
export const pagosDeRetenciones = esquemaPlanilla.table(
  'pagos_de_retenciones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    anio: smallint().notNull(),
    numero: integer().notNull(),
    /** La pone la base: es de embargo si lleva la orden. */
    deEmbargo: boolean().notNull().default(false),
    descuentoId: uuid(),
    localidadId: uuid(),
    grupoDePagoId: uuid(),
    beneficiarioTerceroId: uuid().notNull(),
    entrega: text().$type<EntregaVista>().notNull(),
    receptor: text().notNull(),
    cuentaDeEntrega: text(),
    forma: text().$type<FormaDePagoDeRetencion>().notNull(),
    movimientoId: uuid(),
    medioReal: text(),
    pagador: text(),
    referenciaDelMedio: text(),
    fecha: date({ mode: 'string' }).notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    comprobanteNumero: text(),
    comprobanteFecha: date({ mode: 'string' }),
    separacion: text().$type<SeparacionDelPago>().notNull(),
    motivoDeSeparacion: text(),
    /** Lo que quien pagó había hecho antes, al pagar. Es una foto. */
    coincidencias: text().array().$type<CoincidenciaAlPagar[]>().notNull().default([]),
    estado: text().$type<EstadoDePagoDeRetencion>().notNull().default('vigente'),
    fechaDeAnulacion: date({ mode: 'string' }),
    motivoDeAnulacion: text(),
    /** Quién y cuándo anuló; los pone la base. */
    anuladoPor: uuid(),
    anuladoEn: timestamp({ withTimezone: true }),
    ...autoriaObligatoria(),
  },
  (t) => [
    unique('pagos_de_retenciones_id_empresa_unico').on(t.id, t.empresaId),
    unique('pagos_de_retenciones_numero_unico').on(t.empresaId, t.anio, t.numero),
    ...llavesDePagoDeRetencion(t),
    ...reglasDePagoDeRetencion(t),
    politicaPorEmpresa(),
    politicaPorAlcanceOpcional(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
