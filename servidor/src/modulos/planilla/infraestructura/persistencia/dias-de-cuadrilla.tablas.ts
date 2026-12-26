import { boolean, date, integer, numeric, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type * as datos from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { llaveAlDia, reglasDeAsistencia, reglasDeDia } from './dias.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

export const deLaEmpresa = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

/** Las filas del día se ven enteras o no se ven: por empresa, localidad y grupo. */
export const politicasDelDia = () => [
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
];

/** Las columnas que cada fila hija copia de su día. */
export const ubicacionDelDia = () => ({
  empresaId: deLaEmpresa(),
  diaId: uuid().notNull(),
  localidadId: uuid().notNull(),
  grupoDePagoId: uuid().notNull(),
});

/** Un día de una cuadrilla en una finca (§7.1). No se borra: se corrige o se anula. */
export const diasDeCuadrilla = esquemaPlanilla.table(
  'dias_de_cuadrilla',
  {
    id: idPrimario(),
    empresaId: deLaEmpresa(),
    cuadrillaId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    version: integer().notNull().default(1),
    nadieTrabajo: boolean().notNull().default(false),
    /** La calcula el servidor al comparar con lo que propuso: señal contra gente inventada. */
    sinCambiosDeAsistencia: boolean().notNull().default(false),
    observaciones: text(),
    /** El horario corto con que se anotó el día: queda fijo aunque cambie la configuración. */
    horasDelDiaCorto: numeric({ precision: 4, scale: 2 }),
    estado: text().$type<datos.EstadoDeDia>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...reglasDeDia(t), ...politicasDelDia()],
);

/** Una persona en un día: si vino y qué parte trabajó (§7.2). */
export const asistenciasDelDia = esquemaPlanilla.table(
  'asistencias_del_dia',
  {
    id: idPrimario(),
    ...ubicacionDelDia(),
    trabajadorId: uuid().notNull(),
    situacion: text().$type<datos.SituacionDelDia>().notNull(),
    parte: numeric({ precision: 5, scale: 4 }).notNull(),
    causaDelDiaIncompleto: text().$type<datos.CausaDelDiaIncompleto>(),
    horas: numeric({ precision: 5, scale: 2 }),
    horasExtra: numeric({ precision: 5, scale: 2 }),
    sinTrabajoAsignado: boolean().notNull().default(false),
    conSueldo: boolean().notNull(),
    altaEnElDia: boolean().notNull().default(false),
    /** Horas del día corto entre su jornada; nula: no se le aplicó. */
    parteDeLaJornada: numeric({ precision: 5, scale: 4 }),
    /** Lo que decía `planilla.dias.dia_corto_por_hora` al anotar: se usa si el precio llega después. */
    porHoraSoloMinimo: boolean().notNull().default(false),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...reglasDeAsistencia(t), llaveAlDia('asistencias_del_dia_dia_fk', t, diasDeCuadrilla), ...politicasDelDia()],
);
