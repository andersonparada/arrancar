import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { planillas } from './planillas.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'planillaId'
  | 'trabajadorId'
  | 'relacionId'
  | 'condicionId'
  | 'grupoDePagoId'
  | 'localidadId'
  | 'departamentoId',
  AnyPgColumn
>;

/**
 * Las llaves foráneas de un recibo. Los recibos guardan la foto de con qué se calculó: lo que apuntan no se elimina
 * (`no action`). Solo la planilla borra en cascada, y solo en borrador (el disparador lo exige).
 */
export function llavesDeRecibo(t: Columnas) {
  return [
    foreignKey({
      name: 'recibos_planilla_fk',
      columns: [t.planillaId, t.empresaId],
      foreignColumns: [planillas.id, planillas.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'recibos_trabajador_fk',
      columns: [t.trabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }),
    foreignKey({
      name: 'recibos_relacion_fk',
      columns: [t.relacionId, t.empresaId],
      foreignColumns: [relacionesLaborales.id, relacionesLaborales.empresaId],
    }),
    foreignKey({
      name: 'recibos_condicion_fk',
      columns: [t.condicionId, t.empresaId],
      foreignColumns: [condiciones.id, condiciones.empresaId],
    }),
    ...llavesDeUbicacionDeRecibo(t),
  ];
}

/** El grupo de pago, la localidad y el departamento del recibo (alcance y reportes). */
function llavesDeUbicacionDeRecibo(t: Columnas) {
  return [
    foreignKey({
      name: 'recibos_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
    foreignKey({
      name: 'recibos_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'recibos_departamento_fk',
      columns: [t.departamentoId, t.empresaId],
      foreignColumns: [departamentos.id, departamentos.empresaId],
    }),
  ];
}
