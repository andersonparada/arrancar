import { boolean, date, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { EstadoDeAbono, FormaDeAbono, TipoDeAbono } from '../../dominio/abonos/datos-de-abono.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import {
  indiceDeLaAutorizacion,
  indicesDeAbono,
  llavesDeAbono,
  reglasDeAbono,
} from './abonos-y-reintegros.restricciones.js';

/**
 * Lo que el trabajador devuelve de un anticipo o una deuda con el patrono (abono) y lo que se le devuelve por haberle
 * descontado de más (reintegro). Son dos movimientos con nombre propio y ninguno es un «descuento negativo»
 * (`docs/modulos/diseno-planilla.md` §34 decisión 5 y §37.4). El saldo del descuento resta los abonos vigentes y suma los
 * reintegros vigentes. La localidad y el grupo son los del descuento: la llave compuesta en cascada los sigue cuando la
 * condición de la persona lo mueve.
 */
export const abonosYReintegros = esquemaPlanilla.table(
  'abonos_y_reintegros',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    descuentoId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    tipo: text().$type<TipoDeAbono>().notNull(),
    forma: text().$type<FormaDeAbono>().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    motivo: text().notNull(),
    /** El depósito (abono) o la nota de débito o el cheque (reintegro) de Bancos. */
    movimientoId: uuid(),
    /** Quien recibió el efectivo del abono. */
    recibidoPor: text(),
    /** La novedad con la que el reintegro «en planilla» entra a la siguiente planilla. */
    novedadId: uuid(),
    /** La autorización de devolver con que sale el reintegro de un embargo (PL-EMB). */
    autorizacionId: uuid(),
    /** El abono dejó el saldo en cero y terminó el descuento, sin condonar. */
    terminoElDescuento: boolean().notNull().default(false),
    estado: text().$type<EstadoDeAbono>().notNull().default('vigente'),
    fechaDeAnulacion: date({ mode: 'string' }),
    motivoDeAnulacion: text(),
    /** Quién y cuándo pagó el reintegro por Bancos; en los anteriores a PL-8g los pagó quien los registró (§37.20). */
    pagadoPor: uuid().references(() => usuarios.id),
    fechaDePago: date({ mode: 'string' }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('abonos_id_empresa_unico').on(t.id, t.empresaId),
    ...llavesDeAbono(t),
    ...indicesDeAbono(t),
    indiceDeLaAutorizacion(t),
    ...reglasDeAbono(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
