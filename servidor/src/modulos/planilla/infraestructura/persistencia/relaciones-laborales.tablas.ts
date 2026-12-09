import { boolean, date, foreignKey, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { TipoDeContrato } from '../../dominio/datos-de-puesto.js';
import type { CausaDeFin } from '../../dominio/datos-de-relacion.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { reglasDeRelacion } from './relaciones-laborales.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

/**
 * Cada vez que una persona trabaja para la empresa (`docs/modulos/diseno-planilla.md` §5.9): reingresar es otra
 * relación. Una persona no tiene dos relaciones traslapadas (exclusión en la migración `--custom`). La localidad y el
 * grupo de pago son copia de los del trabajador para el alcance; los mantiene el caso de uso.
 */
export const relacionesLaborales = esquemaPlanilla.table(
  'relaciones_laborales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    trabajadorId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid(),
    fechaDeInicio: date({ mode: 'string' }).notNull(),
    fechaDeFin: date({ mode: 'string' }),
    tipoDeContrato: text().$type<TipoDeContrato>().notNull(),
    /** Obligatoria con plazo fijo u obra determinada; nula con indefinido (D22-9). */
    fechaDeFinEstimada: date({ mode: 'string' }),
    contratoEscrito: boolean().notNull().default(false),
    fechaDeRegistroMintrab: date({ mode: 'string' }),
    causaDeFin: text().$type<CausaDeFin>(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('relaciones_laborales_id_empresa_unico').on(t.id, t.empresaId),
    foreignKey({
      name: 'relaciones_laborales_trabajador_fk',
      columns: [t.trabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }),
    ...reglasDeRelacion(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
