import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { cierresDeCiclo } from './cierres-de-ciclo.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/**
 * La parte del deterioro del cierre que toca a cada salida ya hecha (`diseno-cultivos.md`, CU-CT-c §4.2). Lo que sigue en
 * bodega no se guarda: es el deterioro del cierre menos la suma de estas filas. Es una foto a la fecha del cierre.
 */
export const deterioroPorSalida = esquemaCultivos.table(
  'deterioro_por_salida',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    cierreId: uuid().notNull(),
    movimientoDeEntradaId: uuid().notNull(),
    movimientoDeSalidaId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'deterioro_por_salida_cierre_fk',
      columns: [t.cierreId, t.empresaId, t.localidadId],
      foreignColumns: [cierresDeCiclo.id, cierresDeCiclo.empresaId, cierresDeCiclo.localidadId],
    }),
    foreignKey({
      name: 'deterioro_por_salida_entrada_fk',
      columns: [t.movimientoDeEntradaId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    foreignKey({
      name: 'deterioro_por_salida_salida_fk',
      columns: [t.movimientoDeSalidaId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    check('deterioro_por_salida_monto_valido', sql`${t.monto} > 0`),
    check('deterioro_por_salida_distintos', sql`${t.movimientoDeEntradaId} <> ${t.movimientoDeSalidaId}`),
    unique('deterioro_por_salida_unico').on(t.cierreId, t.movimientoDeEntradaId, t.movimientoDeSalidaId),
    index('deterioro_por_salida_entrada_idx').on(t.movimientoDeEntradaId),
    index('deterioro_por_salida_salida_idx').on(t.movimientoDeSalidaId),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
