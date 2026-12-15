import { and, eq, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HembraParaIndicadores } from '../../dominio/indicadores-del-hato.js';
import { animales } from './animales.tablas.js';
import { lactancias, partos } from './partos.tablas.js';
import { diagnosticos, servicios } from './servicios.tablas.js';

type Hembras = Map<string, HembraParaIndicadores>;

async function agregarServiciosYDiagnosticos(hembras: Hembras, donde: SQL | undefined): Promise<void> {
  const db = transaccionEnCurso();
  const delServicio = await db
    .select({ hembraId: servicios.hembraId, fecha: servicios.fecha })
    .from(servicios)
    .innerJoin(animales, eq(animales.id, servicios.hembraId))
    .where(donde);
  for (const { hembraId, fecha } of delServicio) hembras.get(hembraId)?.servicios.push(fecha);
  const delDiagnostico = await db
    .select({
      hembraId: diagnosticos.hembraId,
      fecha: diagnosticos.fecha,
      resultado: diagnosticos.resultado,
      diasDeGestacion: diagnosticos.diasDeGestacion,
    })
    .from(diagnosticos)
    .innerJoin(animales, eq(animales.id, diagnosticos.hembraId))
    .where(donde);
  for (const { hembraId, ...d } of delDiagnostico) hembras.get(hembraId)?.diagnosticos.push(d);
}

async function agregarPartosYLactancias(hembras: Hembras, donde: SQL | undefined): Promise<void> {
  const db = transaccionEnCurso();
  const delParto = await db
    .select({ madreId: partos.madreId, fecha: partos.fecha, tipo: partos.tipo, criasVivas: partos.criasVivas })
    .from(partos)
    .innerJoin(animales, eq(animales.id, partos.madreId))
    .where(and(donde, eq(partos.estado, 'vigente')));
  for (const { madreId, ...p } of delParto) hembras.get(madreId)?.partos.push(p);
  const delaLactancia = await db
    .select({ hembraId: lactancias.hembraId, desde: lactancias.desde, hasta: lactancias.hasta })
    .from(lactancias)
    .innerJoin(animales, eq(animales.id, lactancias.hembraId))
    .where(donde)
    .orderBy(lactancias.desde);
  for (const { hembraId, ...l } of delaLactancia) hembras.get(hembraId)?.lactancias.push(l);
}

/**
 * Las hembras en el hato que el operador ve con su historia reproductiva, leída en bloque (una consulta por tabla);
 * la RLS de cada tabla limita por la finca del animal.
 */
export async function hembrasConHistoria({ localidadId }: { localidadId?: string }): Promise<HembraParaIndicadores[]> {
  const donde = and(
    eq(animales.sexo, 'hembra'),
    eq(animales.estado, 'en_hato'),
    localidadId ? eq(animales.localidadId, localidadId) : undefined,
  );
  const filas = await transaccionEnCurso()
    .select({
      id: animales.id,
      especie: animales.especie,
      categoria: animales.categoria,
      fechaDeNacimiento: animales.fechaDeNacimiento,
    })
    .from(animales)
    .where(donde);
  const hembras: Hembras = new Map(
    filas.map((fila) => [fila.id, { ...fila, servicios: [], diagnosticos: [], partos: [], lactancias: [] }]),
  );
  await agregarServiciosYDiagnosticos(hembras, donde);
  await agregarPartosYLactancias(hembras, donde);
  return [...hembras.values()];
}
