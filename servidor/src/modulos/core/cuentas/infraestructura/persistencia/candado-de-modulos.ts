import { sql } from 'drizzle-orm';
import type { Ejecutor } from '../../../base-datos/conexion.js';

const clave = (cuentaId: string) => sql`hashtextextended(${`core.modulos:${cuentaId}`}, 0)`;

/** Candado consultivo de transacción sobre los módulos contratados de una cuenta. */
export async function tomarCandadoExclusivoDeModulos(ejecutor: Ejecutor, cuentaId: string): Promise<void> {
  await ejecutor.execute(sql`select pg_advisory_xact_lock(${clave(cuentaId)})`);
}

/** Lo toma quien enciende algo que exige un módulo activo; espera a que termine quien desactiva módulos. */
export async function tomarCandadoCompartidoDeModulos(ejecutor: Ejecutor, cuentaId: string): Promise<void> {
  await ejecutor.execute(sql`select pg_advisory_xact_lock_shared(${clave(cuentaId)})`);
}
