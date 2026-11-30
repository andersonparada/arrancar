import { pgSchema } from 'drizzle-orm/pg-core';

/** Esquema de PostgreSQL del módulo Ventas y cobros (clave `cuentas-por-cobrar`): todas sus tablas viven aquí. */
export const esquemaCuentasPorCobrar = pgSchema('cuentas_por_cobrar');
