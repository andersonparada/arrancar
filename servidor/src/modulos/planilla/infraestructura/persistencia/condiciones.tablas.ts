import { boolean, date, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type {
  ClaseDeTrabajo,
  DestinoDelCosto,
  Jornada,
  TipoDePago,
  UnidadDelSalario,
} from '../../dominio/datos-de-puesto.js';
import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { reglasDeCondicion } from './condiciones.restricciones.js';
import { indicesDeCondicion, llavesDeCondicion } from './condiciones.llaves.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Lo que rige el trabajo de una persona desde una fecha hasta la siguiente (`docs/modulos/diseno-planilla.md` §3.6 y
 * §5.10): grupo de pago, localidad, puesto, jornada, tipo de pago y salario. Copia el puesto y se ajusta para la persona.
 * Sin traslape por relación (exclusión en la migración `--custom`). El puesto no se elimina mientras alguna condición lo
 * use (`no action`). Con recibos la condición no se edita: los recibos guardan lo que se pagó con ella (PL-4).
 */
export const condiciones = esquemaPlanilla.table(
  'condiciones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    relacionId: uuid().notNull(),
    vigenteDesde: date({ mode: 'string' }).notNull(),
    vigenteHasta: date({ mode: 'string' }),
    /** Cuándo se envió a la DGT la modificación del contrato escrito que trae esta condición (CT art. 28). */
    fechaDeEnvioADgt: date({ mode: 'string' }),
    grupoDePagoId: uuid().notNull(),
    localidadId: uuid().notNull(),
    departamentoId: uuid(),
    puestoId: uuid().notNull(),
    nombreDelPuesto: text().notNull(),
    ajustada: boolean().notNull().default(false),
    actividad: text().$type<ActividadDeSalarioMinimo>().notNull(),
    jornada: text().$type<Jornada>().notNull(),
    horasSemanales: numeric({ precision: 4, scale: 1 }),
    tipoDePago: text().$type<TipoDePago>().notNull(),
    claseDeTrabajo: text().$type<ClaseDeTrabajo>().notNull(),
    salarioBase: numeric({ precision: 14, scale: 2 }),
    unidadDelSalario: text().$type<UnidadDelSalario>(),
    destinoDelCosto: text().$type<DestinoDelCosto>().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('condiciones_id_empresa_unico').on(t.id, t.empresaId),
    /** Destino de la llave de los conceptos: garantiza que la copia de localidad y grupo coincide (S4). */
    unique('condiciones_alcance_unico').on(t.id, t.localidadId, t.grupoDePagoId, t.empresaId),
    ...llavesDeCondicion(t),
    ...indicesDeCondicion(t),
    ...reglasDeCondicion(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
