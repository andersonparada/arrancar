import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { municipios } from '../../../core/geografia/infraestructura/persistencia/geografia.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'cuentaId'
  | 'terceroId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'vecindadDepartamentoCodigo'
  | 'vecindadMunicipioCodigo',
  AnyPgColumn
>;

/** Las llaves foráneas de un trabajador: la persona va con la cuenta (S11) y la localidad y el grupo con la empresa. */
export function llavesDeTrabajador(t: Columnas) {
  return [
    foreignKey({
      name: 'trabajadores_tercero_fk',
      columns: [t.terceroId, t.cuentaId],
      foreignColumns: [terceros.id, terceros.cuentaId],
    }),
    foreignKey({
      name: 'trabajadores_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'trabajadores_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
    foreignKey({
      name: 'trabajadores_vecindad_fk',
      columns: [t.vecindadDepartamentoCodigo, t.vecindadMunicipioCodigo],
      foreignColumns: [municipios.departamentoCodigo, municipios.codigo],
    }),
  ];
}
