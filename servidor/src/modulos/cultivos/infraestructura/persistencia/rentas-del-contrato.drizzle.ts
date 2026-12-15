import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RentaDelContrato } from '../../dominio/vida-de-renta.js';
import { asignaciones } from './asignaciones.tablas.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';

type FilaDeRenta = Awaited<ReturnType<typeof filasDeRentas>>[number];

function filasDeRentas(contratoId: string) {
  return transaccionEnCurso()
    .select({
      cicloId: asignaciones.cicloId,
      mes: asignaciones.mes,
      cantidad: asignaciones.cantidad,
      articuloId: asignaciones.articuloId,
      siembra: ciclos.fechaDeSiembra,
      planeada: ciclos.fechaDeSiembraPlaneada,
      cierre: ciclos.fechaDeCierre,
      cosecha: ciclos.fechaDeCosechaEsperada,
    })
    .from(asignaciones)
    .leftJoin(ciclos, eq(asignaciones.cicloId, ciclos.id))
    .where(
      and(
        eq(asignaciones.contratoId, contratoId),
        eq(asignaciones.estado, 'vigente'),
        eq(asignaciones.origen, 'renta_en_especie'),
      ),
    );
}

async function parcelasDeLosCiclos(cicloIds: string[]): Promise<Array<{ cicloId: string; parcelaId: string }>> {
  if (cicloIds.length === 0) return [];
  return transaccionEnCurso()
    .select({ cicloId: parcelasDeCiclos.cicloId, parcelaId: parcelasDeCiclos.parcelaId })
    .from(parcelasDeCiclos)
    .where(inArray(parcelasDeCiclos.cicloId, cicloIds));
}

function aRenta(fila: FilaDeRenta, parcelas: string[]): RentaDelContrato {
  return {
    cicloId: fila.cicloId,
    mes: fila.mes ?? '',
    cantidad: fila.cantidad ?? '0',
    articuloId: fila.articuloId ?? '',
    desde: fila.cicloId ? (fila.siembra ?? fila.planeada) : null,
    hasta: fila.cicloId ? (fila.cierre ?? fila.cosecha) : null,
    parcelasDelCiclo: parcelas,
  };
}

/**
 * Las rentas vigentes de un contrato en todos sus destinos, con las fechas y parcelas de su ciclo. Todas son de la
 * localidad del contrato, así que la seguridad por localidad ve las mismas filas que quien devenga. Quien llama ya tomó
 * el candado del contrato.
 */
export async function rentasVigentesDelContrato(contratoId: string): Promise<RentaDelContrato[]> {
  const filas = await filasDeRentas(contratoId);
  const cicloIds = [...new Set(filas.flatMap(({ cicloId }) => (cicloId ? [cicloId] : [])))];
  const parcelas = await parcelasDeLosCiclos(cicloIds);
  return filas.map((fila) =>
    aRenta(
      fila,
      parcelas.filter((p) => p.cicloId === fila.cicloId).map((p) => p.parcelaId),
    ),
  );
}
