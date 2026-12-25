import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

type Columnas = Record<
  'empresaId' | 'lineaId' | 'localidadId' | 'grupoDePagoId' | 'tarjetaId' | 'localidadDeDestinoId' | 'departamentoId',
  AnyPgColumn
>;

/** La línea (con su alcance copiado, S4; borra en cascada). */
const llaveALaLinea = (t: Columnas) =>
  foreignKey({
    name: 'repartos_de_linea_linea_fk',
    columns: [t.lineaId, t.localidadId, t.grupoDePagoId, t.empresaId],
    foreignColumns: [
      lineasDeRecibo.id,
      lineasDeRecibo.localidadId,
      lineasDeRecibo.grupoDePagoId,
      lineasDeRecibo.empresaId,
    ],
  }).onDelete('cascade');

/** La línea, la tarjeta del día y el destino. */
export function llavesDeRepartoDeLinea(t: Columnas) {
  return [
    llaveALaLinea(t),
    foreignKey({
      name: 'repartos_de_linea_tarjeta_fk',
      columns: [t.tarjetaId, t.empresaId],
      foreignColumns: [tarjetasDelDia.id, tarjetasDelDia.empresaId],
    }),
    foreignKey({
      name: 'repartos_de_linea_destino_fk',
      columns: [t.localidadDeDestinoId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'repartos_de_linea_departamento_fk',
      columns: [t.departamentoId, t.empresaId],
      foreignColumns: [departamentos.id, departamentos.empresaId],
    }),
  ];
}
