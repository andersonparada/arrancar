import { sql } from 'drizzle-orm';
import { bd } from '../../../core/base-datos/conexion.js';
import type { ColaDeSolicitudes, CupoDeToma, Tomada } from '../../aplicacion/puertos/repositorio-del-envio.js';

interface Fila extends Record<string, unknown> {
  id: string;
  empresa_id: string;
  cuenta_id: string;
  solicitada_por: string;
  operacion: Tomada['operacion'];
  accion: Tomada['accion'];
  toma_id: string;
}

/** Las dos funciones que cruzan empresas: solo devuelven identificadores. */
export class ColaDeSolicitudesPostgres implements ColaDeSolicitudes {
  async vencer(): Promise<void> {
    await bd.execute(sql`select facturacion_fel.vencer_tomas()`);
  }

  async tomar({ limite, segundos, porEmpresa, pausados }: CupoDeToma): Promise<Tomada[]> {
    const lista = sql`array[${sql.join(
      pausados.map((uno) => sql`${uno}`),
      sql`, `,
    )}]::text[]`;
    const { rows } = await bd.execute<Fila>(
      sql`select * from facturacion_fel.tomar_solicitudes(${limite}, ${segundos}, ${porEmpresa}, ${lista})`,
    );
    return rows.map((fila) => ({
      id: fila.id,
      empresaId: fila.empresa_id,
      cuentaId: fila.cuenta_id,
      solicitadaPor: fila.solicitada_por,
      operacion: fila.operacion,
      accion: fila.accion,
      tomaId: fila.toma_id,
    }));
  }
}
