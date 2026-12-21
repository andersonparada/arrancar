import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas = Record<'empresaId' | 'trabajadorId' | 'relacionId' | 'localidadId' | 'grupoDePagoId', AnyPgColumn>;

/**
 * La localidad y el grupo de la protección son copia de los de su relación (alcance), como en `saldos_iniciales`: la
 * localidad se corrige sola al mover la relación (`on update cascade`) y el paso de «sin grupo» a un grupo lo copia
 * `planilla.ubicar_protecciones_de`. Ninguna llave borra en cascada: la protección se conserva permanentemente y la
 * persona o la relación que la tiene no se pueden eliminar (solo se borra con la empresa entera).
 */
export function llavesDeProteccionDeMaternidad(t: Columnas) {
  return [...llavesDeLaPersona(t), ...llavesDeLaUbicacion(t)];
}

function llavesDeLaPersona(t: Columnas) {
  return [
    foreignKey({
      name: 'protecciones_de_maternidad_trabajador_fk',
      columns: [t.trabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }),
    foreignKey({
      name: 'protecciones_de_maternidad_relacion_fk',
      columns: [t.relacionId, t.empresaId, t.trabajadorId, t.localidadId],
      foreignColumns: [
        relacionesLaborales.id,
        relacionesLaborales.empresaId,
        relacionesLaborales.trabajadorId,
        relacionesLaborales.localidadId,
      ],
    }).onUpdate('cascade'),
    foreignKey({
      name: 'protecciones_de_maternidad_relacion_grupo_fk',
      columns: [t.relacionId, t.empresaId, t.grupoDePagoId],
      foreignColumns: [relacionesLaborales.id, relacionesLaborales.empresaId, relacionesLaborales.grupoDePagoId],
    }).onUpdate('cascade'),
  ];
}

function llavesDeLaUbicacion(t: Columnas) {
  return [
    foreignKey({
      name: 'protecciones_de_maternidad_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'protecciones_de_maternidad_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
  ];
}
