import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { cuadrillas } from './cuadrillas.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';

type Columnas = Record<
  'empresaId' | 'cuadrillaId' | 'clase' | 'localidadId' | 'grupoDePagoId' | 'conceptoDeUnidadesId',
  AnyPgColumn
>;

export function llavesDeJornada(t: Columnas) {
  return [
    foreignKey({
      name: 'jornadas_de_cuadrilla_cuadrilla_fk',
      columns: [t.cuadrillaId, t.clase, t.empresaId],
      foreignColumns: [cuadrillas.id, cuadrillas.clase, cuadrillas.empresaId],
    }),
    foreignKey({
      name: 'jornadas_de_cuadrilla_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'jornadas_de_cuadrilla_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
    foreignKey({
      name: 'jornadas_de_cuadrilla_concepto_de_unidades_fk',
      columns: [t.conceptoDeUnidadesId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
  ];
}
