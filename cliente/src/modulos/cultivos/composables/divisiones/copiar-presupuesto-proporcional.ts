import { apiDivisiones, type Division } from '../../servicios/divisiones.api';
import { apiPresupuesto } from '../../servicios/presupuesto.api';
import { renglonesParaElCicloNuevo } from './copia-proporcional';

/** Cómo salió la copia del presupuesto al ciclo nuevo. */
export interface ResultadoDeLaCopia {
  copiados: number;
  fallidos: number;
}

/**
 * Copia al ciclo nuevo la parte proporcional del presupuesto del origen que falta (el mes de la división y los
 * siguientes). Los renglones se crean de uno en uno con el mismo servicio del presupuesto; si alguno falla se sigue con
 * los demás y se cuentan aparte, para que el operador complete lo que falte.
 */
export async function copiarPresupuestoProporcional(division: Division): Promise<ResultadoDeLaCopia> {
  const delOrigen = await apiPresupuesto.listar(division.cicloDeOrigenId);
  const renglones = renglonesParaElCicloNuevo(delOrigen, division);
  const resultado: ResultadoDeLaCopia = { copiados: 0, fallidos: 0 };
  for (const renglon of renglones) {
    try {
      await apiPresupuesto.crear(division.cicloNuevoId, renglon);
      resultado.copiados += 1;
    } catch {
      resultado.fallidos += 1;
    }
  }
  return resultado;
}

/** El aviso que sigue a dividir, según lo que pasó con la copia del presupuesto. */
export function mensajeDeDivision(division: Division, copia: ResultadoDeLaCopia | null): string {
  const base = `Ciclo «${division.cicloNuevoCodigo}» creado.`;
  if (copia === null) return base;
  if (copia.fallidos > 0) {
    return `${base} Se copiaron ${copia.copiados} renglones del presupuesto y ${copia.fallidos} no se pudieron copiar: complételos en el presupuesto del ciclo nuevo.`;
  }
  return copia.copiados > 0
    ? `${base} Se copiaron ${copia.copiados} renglones del presupuesto, en proporción al área.`
    : `${base} El presupuesto del origen no tenía meses por venir que copiar.`;
}

/** Las divisiones del ciclo, las más recientes primero. */
export const divisionesDelCiclo = (cicloId: string): Promise<Division[]> =>
  apiDivisiones
    .listarDelCiclo(cicloId)
    .then((divisiones) => [...divisiones].sort((a, b) => b.fecha.localeCompare(a.fecha)));

/** La copia que nunca lanza: si algo falla por completo, cuenta un renglón fallido para que el aviso lo diga. */
export async function copiarSinFallar(division: Division): Promise<ResultadoDeLaCopia> {
  try {
    return await copiarPresupuestoProporcional(division);
  } catch {
    return { copiados: 0, fallidos: 1 };
  }
}
