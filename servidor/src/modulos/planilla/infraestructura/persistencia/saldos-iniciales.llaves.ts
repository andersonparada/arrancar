import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas = Record<'empresaId' | 'trabajadorId' | 'relacionId' | 'localidadId' | 'grupoDePagoId', AnyPgColumn>;

/**
 * La persona, la localidad y el grupo del saldo son copia de los de su relación (el alcance de la lectura se apoya en
 * ellas, §5.22 [S4]). Las dos llaves compuestas hacen que la base no deje desviarlas, y al mover la relación de
 * localidad o de grupo la copia se corrige sola. El grupo es opcional, por eso va en su propia llave (una llave con
 * una columna nula no se revisa); el paso de «sin grupo» a un grupo lo copia el repositorio de relaciones.
 */
function llavesDeLaCopiaDeUbicacion(t: Columnas) {
  return [
    foreignKey({
      name: 'saldos_iniciales_relacion_fk',
      columns: [t.relacionId, t.empresaId, t.trabajadorId, t.localidadId],
      foreignColumns: [
        relacionesLaborales.id,
        relacionesLaborales.empresaId,
        relacionesLaborales.trabajadorId,
        relacionesLaborales.localidadId,
      ],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    foreignKey({
      name: 'saldos_iniciales_relacion_grupo_fk',
      columns: [t.relacionId, t.empresaId, t.grupoDePagoId],
      foreignColumns: [relacionesLaborales.id, relacionesLaborales.empresaId, relacionesLaborales.grupoDePagoId],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ];
}

/** Las llaves de un saldo inicial: se borra con su persona y su relación; la localidad y el grupo no se borran. */
export function llavesDeSaldoInicial(t: Columnas) {
  return [
    foreignKey({
      name: 'saldos_iniciales_trabajador_fk',
      columns: [t.trabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }).onDelete('cascade'),
    ...llavesDeLaCopiaDeUbicacion(t),
    foreignKey({
      name: 'saldos_iniciales_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'saldos_iniciales_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
  ];
}
