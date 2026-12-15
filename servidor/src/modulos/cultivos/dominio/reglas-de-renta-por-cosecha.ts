import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import {
  PorcentajeYaDevengadoEnElCiclo,
  RentaExcedeLoPactado,
  RentaRequiereCiclo,
} from './errores-de-renta-en-especie.js';
import type { AvisoDeRenta, PoliticaDeRenta } from './politica-de-renta.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';
import type { CicloDeRenta, RentaDelContrato } from './vida-de-renta.js';

/** La renta depende de la cosecha y no del paso del tiempo: en porcentaje de la cosecha o «por cosecha». */
export function dependeDeLaCosecha(contrato: ContratoDeRenta): boolean {
  return contrato.formaDeRenta === 'especie_porcentaje' || contrato.periodicidad === 'por_cosecha';
}

const sumar = (rentas: readonly RentaDelContrato[]): bigint =>
  rentas.reduce((suma, renta) => suma + cantidadEnDiezmilesimas(renta.cantidad), 0n);

/**
 * La renta del porcentaje y la de «por cosecha» solo se devengan en un ciclo; el porcentaje, una vez por ciclo (en el
 * mes de la cosecha o en cada corte) salvo que la empresa estime por mes y ajuste contra la cosecha real.
 * @throws RentaRequiereCiclo si el destino es la bolsa común.
 * @throws PorcentajeYaDevengadoEnElCiclo si el ciclo ya tiene su renta en porcentaje.
 */
export function exigirCicloYUnaVezPorCiclo(
  contrato: ContratoDeRenta,
  entrada: { politica: PoliticaDeRenta; rentas: readonly RentaDelContrato[]; cicloId: string | null },
): void {
  if (!dependeDeLaCosecha(contrato)) return;
  const { politica, rentas, cicloId } = entrada;
  if (cicloId === null) throw new RentaRequiereCiclo();
  const unaVez = contrato.formaDeRenta === 'especie_porcentaje' && politica.porcentaje === 'a_la_cosecha';
  if (unaVez && rentas.some((renta) => renta.cicloId === cicloId)) throw new PorcentajeYaDevengadoEnElCiclo();
}

function seTraslapan(a: CicloDeRenta | RentaDelContrato, b: RentaDelContrato): boolean {
  const desdeA = a.desde ?? '0000-01-01';
  const desdeB = b.desde ?? '0000-01-01';
  return desdeA <= (b.hasta ?? '9999-12-31') && desdeB <= (a.hasta ?? '9999-12-31');
}

/**
 * Con renta `por_cosecha`, lo devengado en la temporada (los ciclos del contrato que se traslapan con el destino) más lo
 * nuevo no pasa de `cantidadPorPeriodo`. `por_ciclo` cuenta solo el ciclo; `sin_tope_con_aviso` no frena, avisa.
 * @throws RentaExcedeLoPactado si se pasa y la empresa topa.
 */
export function revisarTopeDeRentaPorCosecha(
  contrato: ContratoDeRenta,
  entrada: { politica: PoliticaDeRenta; rentas: readonly RentaDelContrato[]; ciclo: CicloDeRenta; cantidad: string },
): AvisoDeRenta[] {
  const { politica, rentas, ciclo, cantidad } = entrada;
  if (contrato.periodicidad !== 'por_cosecha' || contrato.formaDeRenta !== 'especie_cantidad') return [];
  if (contrato.cantidadPorPeriodo === null) return [];
  const delCiclo = rentas.filter((renta) => renta.cicloId !== null);
  const cuentan =
    politica.topePorCosecha === 'por_ciclo'
      ? delCiclo.filter((renta) => renta.cicloId === ciclo.cicloId)
      : delCiclo.filter((renta) => renta.cicloId === ciclo.cicloId || seTraslapan(ciclo, renta));
  const yaDevengada = sumar(cuentan);
  if (yaDevengada + cantidadEnDiezmilesimas(cantidad) <= cantidadEnDiezmilesimas(contrato.cantidadPorPeriodo))
    return [];
  const exceso = { pactada: contrato.cantidadPorPeriodo, devengada: aTexto(yaDevengada) };
  if (politica.topePorCosecha !== 'sin_tope_con_aviso') throw new RentaExcedeLoPactado(exceso);
  return [
    {
      codigo: 'renta_por_cosecha_sobre_lo_pactado',
      mensaje: `El contrato pacta ${exceso.pactada} por cosecha y la temporada ya lleva ${exceso.devengada} devengadas: revise que no se pase.`,
    },
  ];
}

function aTexto(diezmilesimas: bigint): string {
  return `${diezmilesimas / 10000n}.${String(diezmilesimas % 10000n).padStart(4, '0')}`;
}

/**
 * La renta en porcentaje no pasa del % del contrato × la cosecha del ciclo. Mientras no exista el registro de cosechas
 * (CU-7) el tope es blando: un aviso contra el % × la producción esperada del ciclo, si existe.
 */
export function avisoDePorcentajeSobreLoEsperado(
  contrato: ContratoDeRenta,
  entrada: { rentas: readonly RentaDelContrato[]; ciclo: CicloDeRenta; cantidad: string },
): AvisoDeRenta[] {
  const { rentas, ciclo, cantidad } = entrada;
  if (contrato.formaDeRenta !== 'especie_porcentaje') return [];
  if (contrato.porcentajeDeCosecha === null || ciclo.produccionEsperada === null) return [];
  const [enteros = '0', decimales = ''] = contrato.porcentajeDeCosecha.split('.');
  const centesimas = BigInt(enteros + decimales.padEnd(2, '0').slice(0, 2));
  const tope = (cantidadEnDiezmilesimas(ciclo.produccionEsperada) * centesimas) / 10000n;
  const total = sumar(rentas.filter((renta) => renta.cicloId === ciclo.cicloId)) + cantidadEnDiezmilesimas(cantidad);
  if (total <= tope) return [];
  return [
    {
      codigo: 'renta_sobre_lo_esperado',
      mensaje: `La renta del ciclo (${aTexto(total)}) pasa de ${contrato.porcentajeDeCosecha} % de la producción esperada (${aTexto(tope)}); no podrá pasar de ese % de la cosecha real.`,
    },
  ];
}
