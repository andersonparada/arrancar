import { sql } from 'drizzle-orm';
import type { BaseDatos } from '../../../base-datos/conexion.js';
import type { EmpresasDeLaCuenta } from '../../aplicacion/puertos/duenos-de-empresas.js';

/** Soporte mira las empresas de una cuenta que no es la suya: pasa por `core.todas_las_empresas()`. */
export class EmpresasDeLaCuentaDrizzle implements EmpresasDeLaCuenta {
  constructor(private readonly bd: BaseDatos) {}

  async listar(cuentaId: string): Promise<{ id: string; nombre: string }[]> {
    const { rows } = await this.bd.execute<{ id: string; nombre: string }>(
      sql`select id, nombre from core.todas_las_empresas() where cuenta_id = ${cuentaId}::uuid`,
    );
    return rows;
  }
}
