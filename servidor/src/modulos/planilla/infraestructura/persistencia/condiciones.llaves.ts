import { sql } from 'drizzle-orm';
import { foreignKey, index, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { puestos } from './puestos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

type Columnas = Record<
  'empresaId' | 'relacionId' | 'grupoDePagoId' | 'localidadId' | 'departamentoId' | 'puestoId' | 'vigenteHasta',
  AnyPgColumn
>;

/** Las llaves foráneas de una condición: ninguna borra en cascada (el puesto, el grupo y la localidad no se eliminan en uso). */
export function llavesDeCondicion(t: Columnas) {
  return [
    foreignKey({
      name: 'condiciones_relacion_fk',
      columns: [t.relacionId, t.empresaId],
      foreignColumns: [relacionesLaborales.id, relacionesLaborales.empresaId],
    }),
    foreignKey({
      name: 'condiciones_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
    foreignKey({
      name: 'condiciones_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    ...llavesDeDepartamentoYPuesto(t),
  ];
}

/** Las llaves hacia el departamento y el puesto: el puesto no se elimina mientras una condición lo use. */
function llavesDeDepartamentoYPuesto(t: Columnas) {
  return [
    foreignKey({
      name: 'condiciones_departamento_fk',
      columns: [t.departamentoId, t.empresaId],
      foreignColumns: [departamentos.id, departamentos.empresaId],
    }),
    foreignKey({
      name: 'condiciones_puesto_fk',
      columns: [t.puestoId, t.empresaId],
      foreignColumns: [puestos.id, puestos.empresaId],
    }),
  ];
}

/** Los índices de las consultas por relación, grupo, localidad, departamento y puesto vigente. */
export function indicesDeCondicion(t: Columnas) {
  return [
    index('condiciones_relacion_idx').on(t.relacionId),
    index('condiciones_grupo_idx').on(t.grupoDePagoId),
    index('condiciones_localidad_idx').on(t.localidadId),
    index('condiciones_departamento_idx')
      .on(t.departamentoId)
      .where(sql`${t.departamentoId} is not null`),
    index('condiciones_puesto_vigente_idx')
      .on(t.puestoId)
      .where(sql`${t.vigenteHasta} is null`),
  ];
}
