import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { finEfectivo } from './reglas-de-renta-en-especie.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Lo cosechado de un artículo en un día (cuatro decimales). */
export interface CosechaDelDia {
  fecha: string;
  cantidad: string;
}

/** La cosecha de una parcela que no cae en ningún contrato de ella y se carga al último que venció antes. */
export interface CosechaFueraDeContrato {
  fecha: string;
  contratoId: string;
  numero: number;
  parcelaId: string;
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

/** Una parcela del ciclo con el área sembrada que reparte la cosecha anotada al ciclo entero. */
export interface ParcelaDeLaCosecha {
  parcelaId: string;
  areaSembradaCentesimas: number;
}

/** La parte de una cosecha del ciclo que le toca a una parcela, por su área sembrada (hacia abajo, diezmilésimas). */
const parteDeLaParcela = (cantidad: string, entrada: { parcela: ParcelaDeLaCosecha; areaTotal: number }): bigint =>
  (cantidadEnDiezmilesimas(cantidad) * BigInt(entrada.parcela.areaSembradaCentesimas)) / BigInt(entrada.areaTotal);

/**
 * Lo cosechado que cuenta para el porcentaje de un contrato (`diseno-cultivos.md` §5.11, respuestas del 2026-12-15). Se
 * evalúa parcela por parcela: la cosecha del día, repartida entre las parcelas del ciclo por su área sembrada, cuenta
 * para los contratos de esa parcela que rigen ese día; si ninguno rige, se carga al último contrato vencido de esa misma
 * parcela y se informa. Una parcela sin contrato (tierra propia) no cuenta para nadie y no avisa. Nulo si el ciclo no
 * tiene cosechas del artículo.
 */
export function cosechadoDelContrato(
  contrato: ContratoDeRenta,
  entrada: {
    contratos: readonly ContratoDeRenta[];
    cosechas: readonly CosechaDelDia[];
    parcelas: readonly ParcelaDeLaCosecha[];
  },
): { total: string | null; fuera: CosechaFueraDeContrato[] } {
  if (entrada.cosechas.length === 0) return { total: null, fuera: [] };
  const areaTotal = entrada.parcelas.reduce((suma, parcela) => suma + parcela.areaSembradaCentesimas, 0);
  const propias = entrada.parcelas.filter((parcela) => contrato.parcelaIds.includes(parcela.parcelaId));
  const fuera: CosechaFueraDeContrato[] = [];
  let total = 0n;
  for (const cosecha of entrada.cosechas)
    for (const parcela of propias) {
      const parte = parteQueCuenta({ contrato, cosecha, parcela, contratos: entrada.contratos });
      if (!parte) continue;
      total += parteDeLaParcela(cosecha.cantidad, { parcela, areaTotal });
      if (parte.fuera) fuera.push(parte.fuera);
    }
  return { total: aTexto(total), fuera };
}

/** Si la cosecha de una parcela cuenta para el contrato, y si cayó fuera de su vigencia. */
function parteQueCuenta(entrada: {
  contrato: ContratoDeRenta;
  cosecha: CosechaDelDia;
  parcela: ParcelaDeLaCosecha;
  contratos: readonly ContratoDeRenta[];
}): { fuera: CosechaFueraDeContrato | null } | null {
  const { contrato, cosecha, parcela } = entrada;
  const delaParcela = entrada.contratos.filter((c) => c.parcelaIds.includes(parcela.parcelaId));
  const dia = contratosDelDia(delaParcela, cosecha.fecha);
  if (!dia.cuentan.some((cuenta) => cuenta.contratoId === contrato.contratoId)) return null;
  const fuera = dia.fuera
    ? { fecha: cosecha.fecha, contratoId: contrato.contratoId, numero: contrato.numero, parcelaId: parcela.parcelaId }
    : null;
  return { fuera };
}
