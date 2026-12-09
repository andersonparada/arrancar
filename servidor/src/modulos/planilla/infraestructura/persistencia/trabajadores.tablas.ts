import { boolean, char, date, smallint, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { FormaDeTrabajador, Sexo, TipoDeCuenta } from '../../dominio/datos-de-trabajador.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { llavesDeTrabajador } from './trabajadores.llaves.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { indicesDeTrabajador, reglasDeTrabajador } from './trabajadores.restricciones.js';

/**
 * La ficha laboral de cada persona en la empresa (`docs/modulos/diseno-planilla.md` §5.8, §21.5 y §22): el tercero es la
 * persona; aquí van su afiliación al IGSS, cómo se le paga y los datos del libro de salarios. Cada usuario solo ve los
 * de las localidades y los grupos de pago que tiene asignados. La declaración de mayoría de edad no se reescribe
 * (privilegio por columna, `restricciones-de-planilla.ts`). El DPI, la persona individual y la cuenta bancaria sin DPI
 * viven en Terceros y los revisa el caso de uso.
 */
export const trabajadores = esquemaPlanilla.table(
  'trabajadores',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** La pone la transacción; solo sirve para la llave al tercero de la misma cuenta (S11). */
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    terceroId: uuid().notNull(),
    codigo: text().notNull(),
    sexo: char({ length: 1 }).$type<Sexo>().notNull(),
    fechaDeNacimiento: date({ mode: 'string' }),
    mayoriaDeclaradaPor: uuid().references(() => usuarios.id),
    mayoriaDeclaradaEn: timestamp({ withTimezone: true }),
    vecindadDepartamentoCodigo: char({ length: 2 }).notNull(),
    vecindadMunicipioCodigo: char({ length: 2 }).notNull(),
    nacionalidad: char({ length: 2 }).notNull().default('GT'),
    estadoCivil: text(),
    hijos: smallint(),
    esMadre: boolean().notNull().default(false),
    afiliadoIgss: boolean().notNull(),
    numeroDeAfiliacion: text(),
    motivoSinIgss: text(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid(),
    formaDePago: text().$type<FormaDeTrabajador>().notNull(),
    banco: text(),
    tipoDeCuenta: text().$type<TipoDeCuenta>(),
    numeroDeCuenta: text(),
    cuentaCambiadaEn: timestamp({ withTimezone: true }),
    cuentaCambiadaPor: uuid().references(() => usuarios.id),
    datosIncompletos: boolean().notNull().default(false),
    incompletoDesde: date({ mode: 'string' }),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('trabajadores_id_empresa_unico').on(t.id, t.empresaId),
    ...llavesDeTrabajador(t),
    ...indicesDeTrabajador(t),
    ...reglasDeTrabajador(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
