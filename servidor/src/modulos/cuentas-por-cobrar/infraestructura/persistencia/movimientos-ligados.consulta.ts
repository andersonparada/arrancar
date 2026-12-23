import { and, asc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CobroDeUnaNota } from '../../dominio/cobros/cobros-que-ligan.js';
import { cobros } from './cobros.tablas.js';

/**
 * Los cobros que ligan alguna de esas notas de Bancos, en una sola consulta (la transacción limita a la empresa). Los
 * ids van en un solo arreglo: un parámetro por movimiento no cabe en el protocolo pasados los 65,535.
 */
export async function cobrosDeLasNotas(movimientoIds: readonly string[]): Promise<CobroDeUnaNota[]> {
  const filas = await transaccionEnCurso()
    .select({
      movimientoId: cobros.movimientoId,
      cobroId: cobros.id,
      numeroImpreso: cobros.numeroImpreso,
      numero: cobros.numero,
      estado: cobros.estado,
    })
    .from(cobros)
    .where(
      and(eq(cobros.forma, 'nota_ligada'), sql`${cobros.movimientoId} = any(${sql.param([...movimientoIds])}::uuid[])`),
    )
    .orderBy(asc(cobros.anioDeNumero), asc(cobros.numero));
  return filas.map(({ movimientoId, numeroImpreso, numero, ...fila }) => ({
    ...fila,
    movimientoId: movimientoId!,
    numero: numeroImpreso ?? String(numero),
  }));
}
