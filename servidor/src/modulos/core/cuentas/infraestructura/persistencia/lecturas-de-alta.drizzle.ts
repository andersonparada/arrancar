import { sql } from 'drizzle-orm';
import { fijarTiemposDeConsulta } from '../../../base-datos/tiempos-de-espera.js';
import { transaccionEnCurso } from '../../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { bitacoraSuperacceso } from '../../../bitacora/infraestructura/persistencia/bitacora.tablas.js';
import type { EntradaDeSoporte, FilaDeAlta, LecturasDeAlta } from '../../aplicacion/puertos/lecturas-de-alta.js';

/** Acción que deja cada consulta de la guía en `core.bitacora_superacceso`. */
export const ACCION_ESTADO_DE_ALTA = 'plataforma.cuentas.estado_de_alta';

interface FilaCruda extends Record<string, unknown> {
  empresa_id: string;
  clave: string;
  definida: boolean;
}

/** Un `text[]` con cada clave ligada como parámetro (drizzle expande un arreglo JS como una lista, no como un arreglo). */
const arregloDeTexto = (valores: readonly string[]) =>
  sql`array[${sql.join(
    valores.map((valor) => sql`${valor}`),
    sql`, `,
  )}]::text[]`;

/**
 * Siempre dentro de la unidad de trabajo de soporte: fuera de una transacción la comprobación de superacceso de la
 * función da `false` (no hay `app.usuario_id`) y lanza 42501. Nada de SQL dinámico: los dos parámetros viajan ligados.
 */
export class LecturasDeAltaDrizzle implements LecturasDeAlta {
  async fijarTiempos(): Promise<void> {
    await transaccionEnCurso().execute(sql`select ${fijarTiemposDeConsulta}`);
  }

  async filasDeAlta(cuentaId: string, claves: readonly string[]): Promise<FilaDeAlta[]> {
    const { rows } = await transaccionEnCurso().execute<FilaCruda>(
      sql`select * from core.estado_de_alta_de_la_cuenta(${cuentaId}::uuid, ${arregloDeTexto(claves)})`,
    );
    return rows.map((fila) => ({ empresaId: fila.empresa_id, clave: fila.clave, definida: fila.definida }));
  }

  async registrarConsulta({ usuarioId, cuentaId, direccionIp }: EntradaDeSoporte): Promise<void> {
    await transaccionEnCurso()
      .insert(bitacoraSuperacceso)
      .values({ usuarioId, empresaId: null, accion: ACCION_ESTADO_DE_ALTA, detalle: { cuentaId }, direccionIp });
  }
}
