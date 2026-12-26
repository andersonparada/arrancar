import { date, numeric, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import type * as datos from '../../dominio/horarios-cortos/horario-corto.js';
import { deLaEmpresa } from './dias-de-cuadrilla.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { reglasDeHorarioCorto } from './horarios-cortos.restricciones.js';

/**
 * El horario corto de la empresa (`cuadrillaId` nulo) o de una cuadrilla. Solo se agrega y se anula. Sin alcance por
 * localidad ni grupo a propósito: una fila oculta haría regir la de la empresa sin avisar y pagaría mal.
 */
export const horariosCortos = esquemaPlanilla.table(
  'horarios_cortos',
  {
    id: idPrimario(),
    empresaId: deLaEmpresa(),
    cuadrillaId: uuid(),
    diaDeLaSemana: smallint().notNull(),
    modo: text().$type<datos.ModoDeHorario>().notNull(),
    horas: numeric({ precision: 4, scale: 2 }),
    vigenteDesde: date({ mode: 'string' }).notNull(),
    motivo: text().notNull(),
    estado: text().$type<datos.EstadoDeHorario>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...reglasDeHorarioCorto(t), politicaPorEmpresa()],
);
