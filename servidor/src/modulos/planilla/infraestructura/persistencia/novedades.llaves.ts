import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { asistentesDeJornada } from './asistentes-de-jornada.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { asistenciasDelDia } from './dias-de-cuadrilla.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { planillas } from './planillas.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'trabajadorId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'conceptoId'
  | 'planillaId'
  | 'asistenteId'
  | 'documentoDeOrigenId'
  | 'asistenciaDelDiaId',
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
    foreignKey({
      name: 'novedades_asistente_fk',
      columns: [t.asistenteId, t.documentoDeOrigenId, t.trabajadorId, t.empresaId],
      foreignColumns: [
        asistentesDeJornada.id,
        asistentesDeJornada.jornadaId,
        asistentesDeJornada.trabajadorId,
        asistentesDeJornada.empresaId,
      ],
    }),
    foreignKey({
      name: 'novedades_asistencia_del_dia_fk',
      columns: [t.asistenciaDelDiaId, t.trabajadorId, t.empresaId],
      foreignColumns: [asistenciasDelDia.id, asistenciasDelDia.trabajadorId, asistenciasDelDia.empresaId],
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
