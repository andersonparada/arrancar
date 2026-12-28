import { check, index, integer, jsonb, smallint, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { PlanillaCitada } from '../../aplicacion/dto/impresion.dto.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { recibos } from './recibos.tablas.js';

/**
 * La primera emisión de la constancia de liquidación de un recibo de finiquito aprobado (`docs/modulos/diseno-planilla.md`
 * §26.2 y §26.7 punto 7): la primera impresión es la única original y las siguientes salen como reimpresión. Guarda la
 * versión del texto con que se emitió, que no cambia: la reimpresión usa esa misma. Una fila por recibo; se crea con la
 * primera impresión y solo sube el contador (y la autoría).
 * Congela también las planillas citadas (antes, la ordinaria): la reimpresión repite lo que dijo el original aunque esa planilla se anule después. Cada impresión queda además en `core.auditoria` (`planilla.constancias`).
 */
export const emisionesDeConstancia = esquemaPlanilla.table(
  'emisiones_de_constancia',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .default(deLaTransaccion.empresa())
      .references(() => empresas.id, { onDelete: 'cascade' }),
    reciboId: uuid()
      .notNull()
      .references(() => recibos.id, { onDelete: 'cascade' }),
    /** La versión del texto de la constancia (`TEXTOS_DE_LA_CONSTANCIA`) con que se emitió. */
    versionDelTexto: smallint().notNull(),
    primeraEmisionEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
    impresiones: integer().notNull().default(1),
    /** La planilla ordinaria que la constancia citó en la primera emisión (§34, decisión 3 del 2026-12-16); `null` si no había. */
    ordinariaCitadaNumero: integer(),
    ordinariaCitadaAnio: smallint(),
    /** Desde la versión 4 del texto: las planillas citadas en la primera emisión (QA-10); en las anteriores, `null`. */
    planillasCitadas: jsonb().$type<PlanillaCitada[]>(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('emisiones_de_constancia_unica').on(t.reciboId),
    index('emisiones_de_constancia_empresa_idx').on(t.empresaId),
    check('emisiones_de_constancia_valida', sql`${t.versionDelTexto} >= 1 and ${t.impresiones} >= 1`),
    check(
      'emisiones_de_constancia_ordinaria_completa',
      sql`(${t.ordinariaCitadaNumero} is null) = (${t.ordinariaCitadaAnio} is null)`,
    ),
    politicaPorEmpresa(),
  ],
);
