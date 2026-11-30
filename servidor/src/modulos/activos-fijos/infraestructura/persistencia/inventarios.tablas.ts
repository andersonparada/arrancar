import { date, integer, smallint, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { EstadoDeInventario } from '../../dominio/inventario.js';
import { esquemaActivosFijos } from './esquema.tablas.js';
import { indicesDeInventario, llavesDeInventario, reglasDeInventario } from './inventarios.llaves-y-reglas.js';

/**
 * Los inventarios físicos (diseño §5.13): un conteo por localidad o de toda la empresa (`localidad_id` nulo), uno en
 * curso por localidad. Se cierra o se anula; nunca se borra. Solo `politicaPorEmpresa()`.
 */
export const inventarios = esquemaActivosFijos.table(
  'inventarios',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    anioDeNumero: smallint().notNull(),
    localidadId: uuid(),
    fechaDeInicio: date({ mode: 'string' }).notNull(),
    estado: text().$type<EstadoDeInventario>().notNull().default('en_curso'),
    cerradoEn: timestamp({ withTimezone: true }),
    cerradoPor: uuid(),
    participantes: text().notNull(),
    observaciones: text(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('inventarios_id_empresa_unico').on(t.id, t.empresaId),
    unique('inventarios_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
    ...llavesDeInventario(t),
    ...indicesDeInventario(t),
    ...reglasDeInventario(t),
    politicaPorEmpresa(),
  ],
);
