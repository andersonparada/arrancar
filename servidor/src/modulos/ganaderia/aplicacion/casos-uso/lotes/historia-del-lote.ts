import type { HistoriaDelLote } from '../../../dominio/errores-de-lotes.js';
import { saldoAl } from '../../../dominio/saldo-diario.js';
import type { DependenciasDeLotes } from './dependencias-de-lotes.js';

type Fuentes = Pick<DependenciasDeLotes, 'pertenencias' | 'movimientos' | 'registros'>;

const primera = (fechas: (string | null)[]) => fechas.filter((f) => f !== null).sort()[0] ?? null;
const ultima = (fechas: (string | null)[]) =>
  fechas
    .filter((f) => f !== null)
    .sort()
    .at(-1) ?? null;

/**
 * Lo que ya pasó en el lote, por sus animales, por su libro de cabezas y por sus registros diarios, y cuántas tiene hoy. `conHistoria` cuenta
 * también lo anulado: el lote ya no cambia de manejo ni se borra.
 */
export async function historiaDelLote(
  { pertenencias, movimientos, registros }: Fuentes,
  loteId: string,
): Promise<HistoriaDelLote & { cabezas: number }> {
  const animales = await pertenencias.historiaDelLote(loteId);
  const libro = (await movimientos.delLote(loteId)).map((m) => m.instantanea());
  const vigentes = libro.filter((m) => m.estado === 'vigente');
  const anotados = (await registros.delLote(loteId)).map((r) => r.instantanea());
  const fechas = [...vigentes, ...anotados.filter((r) => r.estado === 'vigente')].map((r) => r.fecha);
  return {
    primerTraslado: animales.primerTraslado,
    primeraEntrada: primera([animales.primeraEntrada, ...fechas]),
    ultimaSalida: ultima([animales.ultimaSalida, ...fechas]),
    conHistoria: libro.length > 0 || anotados.length > 0 || animales.primeraEntrada !== null,
    cabezas: (await pertenencias.cabezasVigentes(loteId)) + saldoAl(vigentes),
  };
}
