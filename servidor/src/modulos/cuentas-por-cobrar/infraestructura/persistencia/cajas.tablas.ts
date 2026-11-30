import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicasDelRegistroConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { largo, type Cols } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/** `con_turno` es una caja física con turnos; `directa` es la caja de sistema para vender sin caja (una por empresa). */
export type ClaseDeCaja = 'con_turno' | 'directa';

/** Lo que cualquiera de la empresa puede ver de la caja directa: solo su nombre (§24.8-M). */
const LA_CAJA_DIRECTA_SE_VE = `clase = 'directa'`;

type T = Cols<'id' | 'empresaId' | 'nombre' | 'clase' | 'localidadId' | 'bodegaId' | 'activa'>;

const llaves = (t: T) => [
  foreignKey({
    name: 'cajas_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'cajas_bodega_fk',
    columns: [t.bodegaId, t.empresaId],
    foreignColumns: [bodegas.id, bodegas.empresaId],
  }),
];

const unicosEIndices = (t: T) => [
  unique('cajas_id_empresa_unico').on(t.id, t.empresaId),
  unique('cajas_id_empresa_clase_unico').on(t.id, t.empresaId, t.clase),
  uniqueIndex('cajas_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
  uniqueIndex('cajas_directa_unica')
    .on(t.empresaId)
    .where(sql`${t.clase} = 'directa'`),
  index('cajas_localidad_idx')
    .on(t.localidadId)
    .where(sql`${t.localidadId} is not null`),
  index('cajas_bodega_idx')
    .on(t.bodegaId)
    .where(sql`${t.bodegaId} is not null`),
];

const checks = (t: T) => [
  largo('cajas_nombre_largo', t.nombre, 80),
  check('cajas_clase_valida', sql`${t.clase} in ('con_turno', 'directa')`),
  check('cajas_directa_activa', sql`${t.clase} <> 'directa' or ${t.activa}`),
];

const POLITICAS_DE_ALCANCE = politicasDelRegistroConAlcance(ALCANCE_DE_CAJAS, LA_CAJA_DIRECTA_SE_VE);

/**
 * Las cajas de la empresa. La caja `directa` la crea el disparador `preparar_empresa` al crear la empresa (no se edita
 * su clase, no se inactiva ni se borra); las demás se asignan por usuario (`accesos_a_cajas`). `bodega_id` es nula:
 * solo hace falta para vender algo que descargue existencias (§24.2). Las llaves de lo que apunte a una caja usan
 * `cajas_id_empresa_unico` y, para saber si es la directa, `cajas_id_empresa_clase_unico`.
 */
export const cajas = esquemaCuentasPorCobrar.table(
  'cajas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    clase: text().$type<ClaseDeCaja>().notNull().default('con_turno'),
    localidadId: uuid(),
    bodegaId: uuid(),
    activa: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llaves(t), ...unicosEIndices(t), ...checks(t), politicaPorEmpresa(), ...POLITICAS_DE_ALCANCE],
);
