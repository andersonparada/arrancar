import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { finEfectivo } from './reglas-de-renta-en-especie.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';
import { mandaEl } from './tierra-del-contrato.js';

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

/** Una parcela del ciclo con el área sembrada que reparte la cosecha anotada al ciclo entero. */
export interface ParcelaDeLaCosecha {
  parcelaId: string;
  areaSembradaCentesimas: number;
}

/** La parte de una cosecha del ciclo que le toca a una parcela, por su área sembrada (hacia abajo, diezmilésimas). */
const parteDeLaParcela = (cantidad: string, entrada: { parcela: ParcelaDeLaCosecha; areaTotal: number }): bigint =>
  (cantidadEnDiezmilesimas(cantidad) * BigInt(entrada.parcela.areaSembradaCentesimas)) / BigInt(entrada.areaTotal);

/**
 * Lo cosechado que cuenta para el porcentaje de un contrato (`diseno-cultivos.md` §5.11 y
 * `diseno-centros-de-costo.md` §5.1). Se evalúa parcela por parcela: la cosecha del día, repartida entre las parcelas
 * del ciclo por su área sembrada, cuenta si ese día el contrato es el que manda en la parcela; si ya no regía (nadie
 * mandaba y fue el último en vencer) se informa. Una parcela sin contrato (tierra propia) no cuenta para nadie y no
 * avisa. Nulo si el ciclo no tiene cosechas del artículo.
 */
export function cosechadoDelContrato(
  contrato: ContratoDeRenta,
  entrada: { cosechas: readonly CosechaDelDia[]; parcelas: readonly ParcelaDeLaCosecha[] },
): { total: string | null; fuera: CosechaFueraDeContrato[] } {
  if (entrada.cosechas.length === 0) return { total: null, fuera: [] };
  const areaTotal = entrada.parcelas.reduce((suma, parcela) => suma + parcela.areaSembradaCentesimas, 0);
  const { contratoId, numero } = contrato;
  const fuera: CosechaFueraDeContrato[] = [];
  let total = 0n;
  for (const { fecha, cantidad } of entrada.cosechas)
    for (const parcela of entrada.parcelas) {
      const { parcelaId } = parcela;
      if (!mandaEl(contrato, parcelaId, fecha)) continue;
      total += parteDeLaParcela(cantidad, { parcela, areaTotal });
      if (!rigeEn(contrato, fecha)) fuera.push({ fecha, contratoId, numero, parcelaId });
    }
  return { total: aTexto(total), fuera };
}
