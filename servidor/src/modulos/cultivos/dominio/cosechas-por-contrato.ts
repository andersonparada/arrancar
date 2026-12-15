import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { finEfectivo } from './reglas-de-renta-en-especie.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Lo cosechado de un artículo en un día (cuatro decimales). */
export interface CosechaDelDia {
  fecha: string;
  cantidad: string;
}

/** Una cosecha que no cae en ningún contrato y se carga al último que venció antes de ella. */
export interface CosechaFueraDeContrato {
  fecha: string;
  contratoId: string;
  numero: number;
}

const rigeEn = (contrato: ContratoDeRenta, fecha: string): boolean =>
  contrato.fechaDeInicio <= fecha && finEfectivo(contrato) >= fecha;

/** El contrato que venció más tarde antes de la fecha; con empate, el de menor número. Nulo si ninguno había vencido. */
function ultimoVencidoAntesDe(contratos: readonly ContratoDeRenta[], fecha: string): ContratoDeRenta | null {
  const vencidos = contratos.filter((contrato) => finEfectivo(contrato) < fecha);
  const ordenados = [...vencidos].sort((a, b) => finEfectivo(b).localeCompare(finEfectivo(a)) || a.numero - b.numero);
  return ordenados[0] ?? null;
}

/** Los contratos a los que cuenta la cosecha de un día: los que regían ese día o, si ninguno, el último que venció antes. */
function contratosDelDia(contratos: readonly ContratoDeRenta[], fecha: string) {
  const vigentes = contratos.filter((contrato) => rigeEn(contrato, fecha));
  if (vigentes.length > 0) return { cuentan: vigentes, fuera: null };
  const anterior = ultimoVencidoAntesDe(contratos, fecha);
  return { cuentan: anterior ? [anterior] : [], fuera: anterior };
}

/**
 * Lo cosechado que cuenta para el porcentaje de un contrato (`diseno-cultivos.md` §5.11, respuesta del 2026-12-15): las
 * cosechas con fecha dentro de su vigencia. Una cosecha que no cae en ningún contrato del ciclo se carga al último contrato
 * vencido antes de ella, y se informa. Nulo si el ciclo no tiene cosechas del artículo.
 */
export function cosechadoDelContrato(
  contrato: ContratoDeRenta,
  entrada: { contratos: readonly ContratoDeRenta[]; cosechas: readonly CosechaDelDia[] },
): { total: string | null; fuera: CosechaFueraDeContrato[] } {
  if (entrada.cosechas.length === 0) return { total: null, fuera: [] };
  const fuera: CosechaFueraDeContrato[] = [];
  let total = 0n;
  for (const cosecha of entrada.cosechas) {
    const dia = contratosDelDia(entrada.contratos, cosecha.fecha);
    if (!dia.cuentan.some((cuenta) => cuenta.contratoId === contrato.contratoId)) continue;
    total += cantidadEnDiezmilesimas(cosecha.cantidad);
    if (dia.fuera) fuera.push({ fecha: cosecha.fecha, contratoId: contrato.contratoId, numero: contrato.numero });
  }
  return { total: aTexto(total), fuera };
}
