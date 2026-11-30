import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { cajas } from './cajas.tablas.js';
import { columnasDeAnulacion, largoOpcional, restriccionesDeAnulacion, type Cols } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

type TurnoT = Cols<
  | 'id'
  | 'empresaId'
  | 'cajaId'
  | 'claseDeCaja'
  | 'anioDeNumero'
  | 'numero'
  | 'estado'
  | 'cerradoEn'
  | 'fotoDeCierre'
  | 'fechaDeOperacion'
  | 'fondoInicial'
>;

const checksDeTurno = (t: TurnoT) => [
  check('turnos_clase_de_caja_con_turno', sql`${t.claseDeCaja} = 'con_turno'`),
  check('turnos_estado_valido', sql`${t.estado} in ('abierto', 'cerrado')`),
  check('turnos_cierre_coherente', sql`(${t.estado} = 'cerrado') = (${t.cerradoEn} is not null)`),
  check('turnos_foto_de_cierre_coherente', sql`(${t.estado} = 'cerrado') = (${t.fotoDeCierre} is not null)`),
  check('turnos_fondo_no_negativo', sql`${t.fondoInicial} >= 0`),
];

/**
 * Un turno de caja: de que alguien abre hasta que cierra con su arqueo. Una caja tiene a lo sumo uno abierto. La base
 * impide abrir un turno en la caja directa (la llave lleva la clase). Registrar una venta toma `for share` del turno y
 * cerrar toma `for update`.
 */
export const turnos = esquemaCuentasPorCobrar.table(
  'turnos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cajaId: uuid().notNull(),
    claseDeCaja: text().$type<'con_turno'>().notNull().default('con_turno'),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    responsableId: uuid()
      .notNull()
      .references(() => usuarios.id),
    abiertoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
    cerradoEn: timestamp({ withTimezone: true }),
    fechaDeOperacion: date().notNull(),
    fondoInicial: numeric({ precision: 14, scale: 2 }).notNull(),
    estado: text().$type<'abierto' | 'cerrado'>().notNull().default('abierto'),
    fotoDeCierre: jsonb(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'turnos_caja_fk',
      columns: [t.cajaId, t.empresaId, t.claseDeCaja],
      foreignColumns: [cajas.id, cajas.empresaId, cajas.clase],
    }),
    unique('turnos_id_empresa_unico').on(t.id, t.empresaId),
    unique('turnos_id_caja_empresa_unico').on(t.id, t.cajaId, t.empresaId),
    unique('turnos_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
    uniqueIndex('turnos_uno_abierto')
      .on(t.cajaId)
      .where(sql`${t.estado} = 'abierto'`),
    index('turnos_fecha_idx').on(t.empresaId, t.fechaDeOperacion),
    index('turnos_caja_idx').on(t.cajaId),
    ...checksDeTurno(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_CAJAS, 'caja_id'),
  ],
);

type ArqueoT = Cols<
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'clase'
  | 'conteo'
  | 'otrosMedios'
  | 'cheques'
  | 'diferencia'
  | 'efectivoContado'
  | 'efectivoEsperado'
  | 'diferenciaDeCheques'
  | 'chequesContados'
  | 'chequesEsperados'
  | 'motivoDeDiferencia'
>;

/** Los desgloses son listas acotadas: el servidor recalcula los totales y la base solo limita el tamaño. */
const checksDeArqueo = (t: ArqueoT) => [
  check('arqueos_clase_valida', sql`${t.clase} in ('parcial', 'de_cierre')`),
  check('arqueos_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('arqueos_conteo_acotado', sql`jsonb_typeof(${t.conteo}) = 'array' and jsonb_array_length(${t.conteo}) <= 40`),
  check(
    'arqueos_otros_medios_acotados',
    sql`jsonb_typeof(${t.otrosMedios}) = 'array' and jsonb_array_length(${t.otrosMedios}) <= 20`,
  ),
  check(
    'arqueos_cheques_acotados',
    sql`jsonb_typeof(${t.cheques}) = 'array' and jsonb_array_length(${t.cheques}) <= 200`,
  ),
  check('arqueos_diferencia_cuadra', sql`${t.diferencia} = ${t.efectivoContado} - ${t.efectivoEsperado}`),
  check(
    'arqueos_diferencia_de_cheques_cuadra',
    sql`${t.diferenciaDeCheques} = ${t.chequesContados} - ${t.chequesEsperados}`,
  ),
  largoOpcional('arqueos_motivo_de_diferencia_largo', t.motivoDeDiferencia, 300),
  ...restriccionesDeAnulacion('arqueos', t),
];

/**
 * Conteo de la caja dentro de un turno (parcial o de cierre). El servidor recalcula lo contado y la diferencia; los
 * cheques se cuentan uno por uno y aparte del efectivo (§24.10-A4). Un turno tiene a lo sumo un arqueo de cierre
 * vigente. Sin `delete`: se anula con motivo.
 */
export const arqueos = esquemaCuentasPorCobrar.table(
  'arqueos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    turnoId: uuid().notNull(),
    cajaId: uuid().notNull(),
    clase: text().$type<'parcial' | 'de_cierre'>().notNull(),
    realizadoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
    arqueadoPor: uuid()
      .notNull()
      .references(() => usuarios.id),
    conteo: jsonb().notNull().default([]),
    efectivoContado: numeric({ precision: 14, scale: 2 }).notNull(),
    efectivoEsperado: numeric({ precision: 14, scale: 2 }).notNull(),
    diferencia: numeric({ precision: 14, scale: 2 }).notNull(),
    otrosMedios: jsonb().notNull().default([]),
    cheques: jsonb().notNull().default([]),
    chequesContados: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    chequesEsperados: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    diferenciaDeCheques: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    motivoDeDiferencia: text(),
    eraCiego: boolean().notNull().default(false),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'arqueos_turno_fk',
      columns: [t.turnoId, t.cajaId, t.empresaId],
      foreignColumns: [turnos.id, turnos.cajaId, turnos.empresaId],
    }),
    uniqueIndex('arqueos_un_cierre_vigente')
      .on(t.turnoId)
      .where(sql`${t.clase} = 'de_cierre' and ${t.estado} = 'vigente'`),
    index('arqueos_turno_idx').on(t.turnoId),
    ...checksDeArqueo(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_CAJAS, 'caja_id'),
  ],
);
