import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { recibos } from './recibos.tablas.js';
import { tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

type Columnas = Record<
  'empresaId' | 'reciboId' | 'localidadId' | 'grupoDePagoId' | 'localidadDeDestinoId' | 'departamentoId' | 'tarjetaId',
  AnyPgColumn
>;

/** Las llaves de un costo: el recibo (con su alcance copiado, S4; borra en cascada solo en borrador) y el destino. */
export function llavesDeCostoDeRecibo(t: Columnas) {
  return [
    foreignKey({
      name: 'costos_de_recibo_recibo_fk',
      columns: [t.reciboId, t.localidadId, t.grupoDePagoId, t.empresaId],
      foreignColumns: [recibos.id, recibos.localidadId, recibos.grupoDePagoId, recibos.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'costos_de_recibo_tarjeta_fk',
      columns: [t.tarjetaId, t.empresaId],
      foreignColumns: [tarjetasDelDia.id, tarjetasDelDia.empresaId],
    }),
    foreignKey({
      name: 'costos_de_recibo_destino_fk',
      columns: [t.localidadDeDestinoId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'costos_de_recibo_departamento_fk',
      columns: [t.departamentoId, t.empresaId],
      foreignColumns: [departamentos.id, departamentos.empresaId],
    }),
  ];
}
