import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, text, uuid } from 'drizzle-orm/pg-core';
import { idPrimario } from '../../../core/base-datos/columnas.js';
import {
  ASUNTOS_DE_INFORME,
  MEDIOS_DE_INFORME,
  type AsuntoDeInforme,
  type MedioDeInforme,
} from '../../dominio/embargos/datos-de-autorizacion.js';
import {
  autoriaObligatoria,
  columnasDelDescuento,
  listaSql,
  llaveDelDescuento,
  politicasDelDescuento,
} from './alcance-de-descuento.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { planillas } from './planillas.tablas.js';

/**
 * La constancia de lo que se informó al juzgado (`docs/modulos/diseno-planilla.md` §43.3 d). Lo que «falta informar» se
 * deduce; no se guarda. No se borra: se anula.
 */
export const informesAlJuzgado = esquemaPlanilla.table(
  'informes_al_juzgado',
  {
    id: idPrimario(),
    ...columnasDelDescuento(),
    planillaId: uuid(),
    asunto: text().$type<AsuntoDeInforme>().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    medio: text().$type<MedioDeInforme>().notNull(),
    /** Sin acuse queda un aviso. */
    acuse: text(),
    notas: text(),
    estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
    fechaDeAnulacion: date({ mode: 'string' }),
    motivoDeAnulacion: text(),
    ...autoriaObligatoria(),
  },
  (t) => [
    llaveDelDescuento('informes_descuento_fk', t),
    foreignKey({
      name: 'informes_planilla_fk',
      columns: [t.planillaId, t.empresaId],
      foreignColumns: [planillas.id, planillas.empresaId],
    }),
    index('informes_descuento_idx').on(t.descuentoId, t.fecha),
    index('informes_planilla_idx')
      .on(t.planillaId)
      .where(sql`${t.planillaId} is not null`),
    check('informes_asunto_valido', sql`${t.asunto} in (${listaSql(ASUNTOS_DE_INFORME)})`),
    check('informes_medio_valido', sql`${t.medio} in (${listaSql(MEDIOS_DE_INFORME)})`),
    check('informes_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
    check(
      'informes_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null) and (${t.fechaDeAnulacion} is null) = (${t.motivoDeAnulacion} is null)`,
    ),
    check('informes_motivo_largo', sql`char_length(trim(${t.motivoDeAnulacion})) between 10 and 300`),
    ...politicasDelDescuento(),
  ],
);
