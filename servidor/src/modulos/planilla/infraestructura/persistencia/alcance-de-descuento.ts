import { sql } from 'drizzle-orm';
import { foreignKey, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, deLaTransaccion, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';

type Columnas = Record<'descuentoId' | 'localidadId' | 'grupoDePagoId' | 'empresaId', AnyPgColumn>;

/** La empresa y la localidad y el grupo del descuento: se copian para limitar por alcance sin subconsultas. */
export const columnasDelDescuento = () => ({
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  descuentoId: uuid().notNull(),
  localidadId: uuid().notNull(),
  grupoDePagoId: uuid().notNull(),
});

/** Lo que manda sobre dinero: quién lo registró es obligatorio y lo fija un disparador, no la aplicación. */
export const autoriaObligatoria = () => ({
  ...marcasDeTiempo,
  ...autoria,
  creadoPor: uuid().notNull().default(deLaTransaccion.usuario()),
});

/** La llave al descuento, que lo sigue cuando la condición de la persona lo mueve. */
export const llaveDelDescuento = (nombre: string, t: Columnas) =>
  foreignKey({
    name: nombre,
    columns: [t.descuentoId, t.localidadId, t.grupoDePagoId, t.empresaId],
    foreignColumns: [
      descuentosProgramados.id,
      descuentosProgramados.localidadId,
      descuentosProgramados.grupoDePagoId,
      descuentosProgramados.empresaId,
    ],
  }).onUpdate('cascade');

export const politicasDelDescuento = () => [
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
];

/** `'a', 'b'` para un `check … in (…)` a partir de las listas del dominio. */
export const listaSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));
