import { boolean, date, numeric, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { EstadoDeCondonacion, OrigenDeCondonacion, TratamientoDeCondonacion } from '../../dominio/condonacion.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { indicesDeCondonacion, llavesDeCondonacion, reglasDeCondonacion } from './condonaciones.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Cada condonación de un anticipo o una deuda con el patrono (`docs/modulos/diseno-planilla.md` §37.5 f): monto (o
 * desconocido), motivo, tratamiento y la novedad del ingreso afecto. `creado_por` es quién condonó. Solo se agrega. No
 * entra en el saldo: terminar o anular ya cierra el descuento y corregir ya bajó el monto total.
 */
export const condonaciones = esquemaPlanilla.table(
  'condonaciones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    descuentoId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    origen: text().$type<OrigenDeCondonacion>().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    monto: numeric({ precision: 14, scale: 2 }),
    saldoDesconocido: boolean().notNull().default(false),
    motivo: text().notNull(),
    tratamiento: text().$type<TratamientoDeCondonacion>().notNull(),
    novedadId: uuid(),
    estado: text().$type<EstadoDeCondonacion>().notNull().default('vigente'),
    fechaDeAnulacion: date({ mode: 'string' }),
    motivoDeAnulacion: text(),
    /** Quién y cuándo anuló: los escribe el disparador `proteger_condonacion`, no la aplicación (§37.20). */
    anuladaPor: uuid().references(() => usuarios.id),
    anuladaEn: timestamp({ withTimezone: true }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeCondonacion(t),
    ...indicesDeCondonacion(t),
    ...reglasDeCondonacion(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
