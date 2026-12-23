import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { puestos } from './puestos.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'cuentaId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'puestoId'
  | 'encargadoTrabajadorId'
  | 'conceptoDeUnidadesId'
  | 'contratistaTerceroId',
  AnyPgColumn
>;

/** Las llaves de una cuadrilla: ninguna borra en cascada (lo que una cuadrilla usa se inactiva, no se elimina). */
export function llavesDeCuadrilla(t: Columnas) {
  return [
    foreignKey({
      name: 'cuadrillas_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'cuadrillas_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
    foreignKey({
      name: 'cuadrillas_contratista_fk',
      columns: [t.contratistaTerceroId, t.cuentaId],
      foreignColumns: [terceros.id, terceros.cuentaId],
    }),
    ...llavesDeLoPactado(t),
  ];
}

/** El puesto, el encargado y el concepto de unidades de las propias. */
function llavesDeLoPactado(t: Columnas) {
  return [
    foreignKey({
      name: 'cuadrillas_puesto_fk',
      columns: [t.puestoId, t.empresaId],
      foreignColumns: [puestos.id, puestos.empresaId],
    }),
    foreignKey({
      name: 'cuadrillas_encargado_fk',
      columns: [t.encargadoTrabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }),
    foreignKey({
      name: 'cuadrillas_concepto_de_unidades_fk',
      columns: [t.conceptoDeUnidadesId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
  ];
}
