import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas = Record<'empresaId' | 'trabajadorId' | 'relacionId' | 'localidadId' | 'grupoDePagoId', AnyPgColumn>;

/** Las llaves de un saldo inicial: se borra con su persona y su relación; la localidad y el grupo no se borran. */
export function llavesDeSaldoInicial(t: Columnas) {
  return [
    foreignKey({
      name: 'saldos_iniciales_trabajador_fk',
      columns: [t.trabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'saldos_iniciales_relacion_fk',
      columns: [t.relacionId, t.empresaId],
      foreignColumns: [relacionesLaborales.id, relacionesLaborales.empresaId],
    }).onDelete('cascade'),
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
