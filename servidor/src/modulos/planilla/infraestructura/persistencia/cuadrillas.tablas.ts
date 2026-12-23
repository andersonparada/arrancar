import { boolean, date, numeric, text, uuid } from 'drizzle-orm/pg-core';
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
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type {
  ClaseDeCuadrilla,
  DocumentoDeCobro,
  EstadoDeCuadrilla,
} from '../../dominio/cuadrillas/datos-de-cuadrilla.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { llavesDeCuadrilla } from './cuadrillas.llaves.js';
import { indicesDeCuadrilla, reglasDeCuadrilla } from './cuadrillas.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Las cuadrillas de cada empresa (`docs/modulos/diseno-planilla.md` §39.3): personas que trabajan juntas, propias o de un
 * contratista, en cualquier rubro. Las ve quien ve su localidad base y, si es propia, su grupo de pago.
 */
export const cuadrillas = esquemaPlanilla.table(
  'cuadrillas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** Solo para la llave al contratista (S11). */
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    clase: text().$type<ClaseDeCuadrilla>().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid(),
    puestoId: uuid(),
    encargadoTrabajadorId: uuid(),
    conceptoDeUnidadesId: uuid(),
    unidad: text(),
    descripcionDelHecho: text(),
    contratistaTerceroId: uuid(),
    numeroPatronalDelContratista: text(),
    contratoEscrito: boolean(),
    mediosPropios: boolean(),
    empresaDirigeElTrabajo: boolean(),
    documentoDeCobro: text().$type<DocumentoDeCobro>(),
    tarifaDiaria: numeric({ precision: 14, scale: 2 }),
    tarifaPorUnidad: numeric({ precision: 14, scale: 4 }),
    vigenteDesde: date({ mode: 'string' }).notNull(),
    vigenteHasta: date({ mode: 'string' }),
    estado: text().$type<EstadoDeCuadrilla>().notNull().default('abierta'),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeCuadrilla(t),
    ...indicesDeCuadrilla(t),
    ...reglasDeCuadrilla(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
