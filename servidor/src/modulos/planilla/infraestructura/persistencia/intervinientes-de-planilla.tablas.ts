import { sql } from 'drizzle-orm';
import { check, foreignKey, index, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { PAPELES_DE_INTERVINIENTE, type PapelDeInterviniente } from '../../dominio/datos-de-planilla.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { planillas } from './planillas.tablas.js';

const PAPELES = sql.raw(PAPELES_DE_INTERVINIENTE.map((papel) => `'${papel}'`).join(', '));

/**
 * Quién tocó cada planilla (`docs/modulos/diseno-planilla.md` §5.13, S1): quien aprueba no puede ser ninguno de ellos
 * (el disparador de `planillas` lo rechaza, salvo la excepción de la empresa). Se llena desde los casos de uso y el
 * cálculo; solo se agrega o se quita mientras la planilla está en borrador o calculada (disparador).
 */
export const intervinientesDePlanilla = esquemaPlanilla.table(
  'intervinientes_de_planilla',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    planillaId: uuid().notNull(),
    usuarioId: uuid()
      .notNull()
      .references(() => usuarios.id),
    papel: text().$type<PapelDeInterviniente>().notNull(),
    /** El trabajador, la novedad o la jornada que motivó la intervención. */
    referenciaId: uuid(),
    localidadId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'intervinientes_planilla_fk',
      columns: [t.planillaId, t.empresaId],
      foreignColumns: [planillas.id, planillas.empresaId],
    }).onDelete('cascade'),
    unique('intervinientes_unico').on(t.planillaId, t.usuarioId, t.papel, t.referenciaId).nullsNotDistinct(),
    index('intervinientes_usuario_idx').on(t.usuarioId),
    check('intervinientes_papel_valido', sql`${t.papel} in (${PAPELES})`),
    politicaPorEmpresa(),
    politicaPorAlcanceOpcional(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
