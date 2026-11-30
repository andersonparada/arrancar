import { boolean, foreignKey, unique, uuid } from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorCuenta,
} from '../../../core/base-datos/columnas.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Lo que es de la persona y no de la empresa (§12, §24.10-O): si el cliente es trabajador de la empresa y la
 * autorización firmada para descontarle de su sueldo. El crédito (días y límite) vive en `condiciones_de_credito`,
 * por empresa. Por cuenta, como el cliente. La autorización se sube solo por `DocumentosProtegidos` con el recurso
 * dueño `cuentas-por-cobrar.autorizaciones-de-descuento` (S-16). Nunca se borra una fila.
 */
export const condicionesDeCliente = esquemaCuentasPorCobrar.table(
  'condiciones_de_cliente',
  {
    id: idPrimario(),
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    clienteId: uuid().notNull(),
    esTrabajador: boolean().notNull().default(false),
    autorizacionDeDescuentoArchivoId: uuid().references(() => archivos.id),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'condiciones_de_cliente_cliente_fk',
      columns: [t.clienteId, t.cuentaId],
      foreignColumns: [clientes.id, clientes.cuentaId],
    }).onDelete('cascade'),
    unique('condiciones_de_cliente_unico').on(t.clienteId),
    politicaPorCuenta(),
  ],
);
