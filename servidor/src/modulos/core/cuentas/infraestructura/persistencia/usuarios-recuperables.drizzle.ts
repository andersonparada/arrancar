import { sql } from 'drizzle-orm';
import type { Ejecutor } from '../../../base-datos/conexion.js';
import type { UsuariosRecuperables } from '../../aplicacion/puertos/transaccion-de-alta.js';

/** Pasa por una función `security definer` que solo responde sí o no y exige superacceso. */
export class UsuariosRecuperablesDrizzle implements UsuariosRecuperables {
  constructor(private readonly ejecutor: Ejecutor) {}

  async puedeAbrirseleOtraCuenta(usuarioId: string): Promise<boolean> {
    const { rows } = await this.ejecutor.execute<{ puede: boolean }>(
      sql`select core.puede_abrirsele_otra_cuenta(${usuarioId}::uuid) as puede`,
    );
    return rows[0]!.puede;
  }
}
