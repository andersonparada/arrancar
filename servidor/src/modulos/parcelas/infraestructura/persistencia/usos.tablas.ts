import { date, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { UsoDeParcela } from '../../dominio/uso.js';
import { esquemaParcelas } from './esquema.tablas.js';
import { llavesEIndicesDeUso, reglasDeUso } from './usos.restricciones.js';

/**
 * Los períodos de uso de cada parcela (pastoreo, cultivo, bosque…). Sin traslape por parcela: lo garantiza la
 * restricción de exclusión `usos_sin_traslape` (migración `--custom`; `hasta` nulo = sin fin). Solo
 * `politicaPorEmpresa()`: el caso de uso carga la parcela (que sí lleva el alcance por localidad) antes de escribir.
 * `contrato_id` es el contrato otorgado que abrió el uso `cedida_a_terceros` (con su llave compuesta).
 */
export const usos = esquemaParcelas.table(
  'usos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    parcelaId: uuid().notNull(),
    uso: text().$type<UsoDeParcela>().notNull(),
    detalle: text(),
    desde: date({ mode: 'string' }).notNull(),
    hasta: date({ mode: 'string' }),
    licenciaInab: text(),
    contratoId: uuid(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llavesEIndicesDeUso(t), ...reglasDeUso(t), politicaPorEmpresa()],
);
