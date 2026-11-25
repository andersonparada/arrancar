import { sql } from 'drizzle-orm';

/**
 * La clave del candado de una bodega (de la empresa de la transacción): quien abre un conteo lo toma exclusivo y todo
 * movimiento que revisa si la bodega está en conteo lo toma compartido (INV-10).
 */
export const claveDelCandadoDeLaBodega = (bodegaId: string) =>
  sql`hashtextextended('inventarios.bodega:' || current_setting('app.empresa_id', true) || ':' || ${bodegaId}::text, 0)`;
