import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { planillas } from './planillas.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas = Record<
  'empresaId' | 'trabajadorId' | 'localidadId' | 'grupoDePagoId' | 'conceptoId' | 'planillaId',
  AnyPgColumn
>;

/** Las llaves foráneas de una novedad: ninguna borra en cascada (lo que ya se usó no se elimina). */
export function llavesDeNovedad(t: Columnas) {
  return [
    foreignKey({
      name: 'novedades_trabajador_fk',
      columns: [t.trabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }),
    ...llavesDeUbicacionDeNovedad(t),
  ];
}

/** La localidad, el grupo, el concepto y la planilla de la novedad. */
function llavesDeUbicacionDeNovedad(t: Columnas) {
  return [
    foreignKey({
      name: 'novedades_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'novedades_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
    foreignKey({
      name: 'novedades_concepto_fk',
      columns: [t.conceptoId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
    foreignKey({
      name: 'novedades_planilla_fk',
      columns: [t.planillaId, t.empresaId],
      foreignColumns: [planillas.id, planillas.empresaId],
    }),
  ];
}
