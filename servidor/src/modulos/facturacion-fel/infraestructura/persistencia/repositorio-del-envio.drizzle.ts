import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CambiosDelEnvio,
  Intento,
  RepositorioDelEnvio,
  Tomada,
} from '../../aplicacion/puertos/repositorio-del-envio.js';
import type { ContenidoDeSolicitud } from '../../aplicacion/puertos/repositorio-de-solicitudes.js';
import { intentos, respuestas } from './contenidos.tablas.js';
import { RepositorioDeSolicitudesDrizzle } from './repositorio-de-solicitudes.drizzle.js';
import { solicitudes } from './solicitudes.tablas.js';

export class RepositorioDelEnvioDrizzle implements RepositorioDelEnvio {
  private readonly lectura = new RepositorioDeSolicitudesDrizzle();

  buscar(id: string) {
    return this.lectura.buscar(id);
  }

  async contenido({ id, tomaId }: Tomada): Promise<ContenidoDeSolicitud | null> {
    const { rows } = await transaccionEnCurso().execute<{ documento: unknown; xml_enviado: string; frases: unknown }>(
      sql`select * from facturacion_fel.leer_contenido(${id}, ${tomaId})`,
    );
    const fila = rows[0];
    if (!fila) return null;
    return { documento: fila.documento, xmlEnviado: fila.xml_enviado, frases: fila.frases } as ContenidoDeSolicitud;
  }

  async respuesta({ id, tomaId }: Tomada): Promise<Buffer | null> {
    const { rows } = await transaccionEnCurso().execute<{ bytes: Buffer | null }>(
      sql`select facturacion_fel.leer_respuesta(${id}, ${tomaId}) as bytes`,
    );
    return rows[0]?.bytes ?? null;
  }

  async guardarRespuesta({ id, tomaId }: Tomada, bytes: Buffer): Promise<void> {
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    await transaccionEnCurso()
      .insert(respuestas)
      .values({ solicitudId: id, tomaId, bytes, sha256, empresaId: deLaTransaccion.empresa() });
  }

  async liberarRespuestas({ id, tomaId }: Tomada): Promise<void> {
    await transaccionEnCurso().execute(sql`select facturacion_fel.liberar_respuestas(${id}, ${tomaId})`);
  }

  /** En un punto de guardado; el número sale de la tabla y no del contador de las esperas, que puede bajar. */
  async registrarIntento(solicitudId: string, { mensaje, ...intento }: Omit<Intento, 'numero'>): Promise<void> {
    const numero = sql<number>`(select coalesce(max(${intentos.numero}), 0) + 1 from ${intentos} where ${intentos.solicitudId} = ${solicitudId})`;
    const fila = { ...intento, numero, mensaje: mensaje?.slice(0, 1000), solicitudId };
    await transaccionEnCurso().transaction(async (punto) => {
      await punto.insert(intentos).values({ ...fila, empresaId: deLaTransaccion.empresa() });
    });
  }

  async cambiar({ id, tomaId }: Tomada, { soltar, ...cambios }: CambiosDelEnvio): Promise<boolean> {
    const suelta = soltar ? { tomaId: null, tomadaHasta: null } : {};
    const hechas = await transaccionEnCurso()
      .update(solicitudes)
      .set({ ...cambios, ...suelta })
      .where(and(eq(solicitudes.id, id), eq(solicitudes.tomaId, tomaId)))
      .returning({ id: solicitudes.id });
    return hechas.length > 0;
  }

  async marcarAnulada(solicitudId: string, anuladoEn: Date): Promise<void> {
    await transaccionEnCurso().update(solicitudes).set({ anuladoEn }).where(eq(solicitudes.id, solicitudId));
  }
}
