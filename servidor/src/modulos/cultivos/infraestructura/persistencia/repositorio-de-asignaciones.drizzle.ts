import { and, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { violoLaUnicidadDe } from '../../../core/compartido/infraestructura/errores-de-postgres.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { PorcentajeYaDevengadoEnElCiclo, RentaYaDevengada } from '../../dominio/errores-de-renta-en-especie.js';
import type { RepositorioDeAsignaciones } from '../../aplicacion/puertos/asignaciones.js';
import type { Asignacion, AsignacionId } from '../../dominio/asignacion.js';
import { mapeadorDeAsignacion } from './asignacion.mapeador.js';
import type { RentaDelContrato } from '../../dominio/vida-de-renta.js';
import { rentasVigentesDelContrato } from './rentas-del-contrato.drizzle.js';
import { ultimoArticuloDeRentaDelContrato } from './ultima-renta-del-contrato.drizzle.js';
import { asignaciones } from './asignaciones.tablas.js';

/** El candado de las rentas de un contrato; también lo toma quien lee sus rentas para un aviso de Parcelas. */
export async function bloquearRentasDeUnContrato(contratoId: string): Promise<void> {
  await transaccionEnCurso().execute(
    sql`select pg_advisory_xact_lock(hashtext(${`renta-del-contrato:${contratoId}`}))`,
  );
}

/** La tabla tiene seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeAsignacionesDrizzle implements RepositorioDeAsignaciones {
  async buscarBloqueando(id: AsignacionId): Promise<Asignacion | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(asignaciones)
      .where(eq(asignaciones.id, id.valor))
      .for('update');
    return fila ? mapeadorDeAsignacion.aEntidad(fila) : null;
  }

  async agregar(asignacion: Asignacion): Promise<void> {
    try {
      await transaccionEnCurso().insert(asignaciones).values(mapeadorDeAsignacion.aFila(asignacion));
    } catch (error) {
      if (violoLaUnicidadDe(error, 'asignaciones_una_vez_por_ciclo')) throw new PorcentajeYaDevengadoEnElCiclo();
      if (violoLaUnicidadDe(error, 'asignaciones_renta_unica')) throw new RentaYaDevengada();
      throw error;
    }
  }

  /** Solo la anulación cambia: la fecha contable, el motivo y quién y cuándo (que pone la transacción). */
  async guardarAnulacion(asignacion: Asignacion): Promise<void> {
    const { id, estado, anulacion } = asignacion.instantanea();
    await transaccionEnCurso()
      .update(asignaciones)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(asignaciones.id, id.valor));
  }

  async existeRentaVigente(renta: {
    contratoId: string;
    mes: string;
    cicloId: string | null;
    localidadId: string;
  }): Promise<boolean> {
    const destino = renta.cicloId
      ? eq(asignaciones.cicloId, renta.cicloId)
      : and(isNull(asignaciones.cicloId), eq(asignaciones.localidadId, renta.localidadId));
    const [fila] = await transaccionEnCurso()
      .select({ id: asignaciones.id })
      .from(asignaciones)
      .where(
        and(
          eq(asignaciones.contratoId, renta.contratoId),
          eq(asignaciones.mes, renta.mes),
          eq(asignaciones.estado, 'vigente'),
          destino,
        ),
      );
    return fila !== undefined;
  }

  bloquearRentasDelContrato(contratoId: string): Promise<void> {
    return bloquearRentasDeUnContrato(contratoId);
  }

  /** Suma lo devengado en el período; quien llama ya tomó el candado del contrato (`bloquearRentasDelContrato`). */
  async cantidadDevengadaEnPeriodo(renta: { contratoId: string; desde: string; hasta: string }): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<string>`coalesce(sum(${asignaciones.cantidad}), 0)::text` })
      .from(asignaciones)
      .where(
        and(
          eq(asignaciones.contratoId, renta.contratoId),
          gte(asignaciones.mes, renta.desde),
          lte(asignaciones.mes, renta.hasta),
          eq(asignaciones.estado, 'vigente'),
        ),
      );
    return fila?.total ?? '0';
  }

  rentasDelContrato(contratoId: string): Promise<RentaDelContrato[]> {
    return rentasVigentesDelContrato(contratoId);
  }

  ultimoArticuloDelContrato(contratoId: string): Promise<string | null> {
    return ultimoArticuloDeRentaDelContrato(contratoId);
  }
}
