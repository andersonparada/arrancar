import { and, eq, sql } from 'drizzle-orm';
import type { Correlativos, NumeroAsignado, PoliticaDeReinicioAnual } from '../aplicacion/correlativos.js';
import { CorrelativoNoPuedeBajar, exigirNumeroDeCorrelativoEnRango } from '../dominio/numero-de-correlativo.js';
import { correlativos } from './persistencia/correlativos.tablas.js';
import { contextoEnCurso, transaccionEnCurso } from './unidad-de-trabajo-postgres.js';

const ANIO_SIN_REINICIO = 0;

/** El año (`AAAA`) de una fecha `AAAA-MM-DD`. */
const anioDe = (fecha: string): number => Number(fecha.slice(0, 4));

/**
 * Entrega el siguiente número con un solo `insert … on conflict do update … returning`: la fila
 * queda bloqueada hasta el final de la transacción, así dos operaciones de la misma empresa y
 * clave no reciben el mismo número y una que se deshace no consume el suyo.
 */
export class CorrelativosPostgres implements Correlativos {
  constructor(private readonly reinicioAnual: PoliticaDeReinicioAnual) {}

  siguiente(clave: string, fecha: string): Promise<NumeroAsignado> {
    return this.reservar(clave, fecha, 1);
  }

  async reservar(clave: string, fecha: string, cantidad: number): Promise<NumeroAsignado> {
    const contexto = contextoEnCurso();
    const anio = await this.anioDelDocumento(fecha);
    const [fila] = await transaccionEnCurso()
      .insert(correlativos)
      .values({ empresaId: contexto.empresaId, clave, anio, siguiente: cantidad + 1 })
      .onConflictDoUpdate({
        target: [correlativos.empresaId, correlativos.clave, correlativos.anio],
        set: { siguiente: sql`${correlativos.siguiente} + ${cantidad}::int` },
      })
      .returning({ numero: sql<number>`${correlativos.siguiente} - ${cantidad}::int` });
    return { numero: fila!.numero, anio };
  }

  async proximo(clave: string, fecha: string): Promise<NumeroAsignado> {
    const anio = await this.anioDelDocumento(fecha);
    const [fila] = await transaccionEnCurso()
      .select({ siguiente: correlativos.siguiente })
      .from(correlativos)
      .where(
        and(
          eq(correlativos.empresaId, contextoEnCurso().empresaId),
          eq(correlativos.clave, clave),
          eq(correlativos.anio, anio),
        ),
      );
    return { numero: fila?.siguiente ?? 1, anio };
  }

  async fijarProximo(clave: string, fecha: string, numero: number): Promise<void> {
    exigirNumeroDeCorrelativoEnRango(numero);
    const anio = await this.anioDelDocumento(fecha);
    const filas = await transaccionEnCurso()
      .insert(correlativos)
      .values({ empresaId: contextoEnCurso().empresaId, clave, anio, siguiente: numero })
      .onConflictDoUpdate({
        target: [correlativos.empresaId, correlativos.clave, correlativos.anio],
        set: { siguiente: numero },
        setWhere: sql`${correlativos.siguiente} <= ${numero}`,
      })
      .returning({ siguiente: correlativos.siguiente });
    if (filas.length === 0) throw new CorrelativoNoPuedeBajar((await this.proximo(clave, fecha)).numero, numero);
  }

  private async anioDelDocumento(fecha: string): Promise<number> {
    return (await this.reinicioAnual.aplica(contextoEnCurso())) ? anioDe(fecha) : ANIO_SIN_REINICIO;
  }
}
