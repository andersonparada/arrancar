import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import {
  PorcentajeYaDevengadoEnElCiclo,
  RentaExcedeLaCosecha,
  RentaExcedeLoPactado,
  RentaRequiereCiclo,
} from './errores-de-renta-en-especie.js';
import type { AvisoDeRenta, PoliticaDeRenta } from './politica-de-renta.js';
import { cantidadEnDiezmilesimas, dependeDeLaCosecha } from './renta-en-especie.js';
import { mandaEnElRango } from './tierra-del-contrato.js';
import type { CicloDeRenta, RentaDelContrato } from './vida-de-renta.js';

/**
 * La renta en porcentaje que es una sola en el ciclo: con `a_la_cosecha` y mientras no haya cosechas. Se guarda como
 * marca en la renta, para que la base no admita otra.
 */
export function seDevengaUnaVezPorCiclo(
  contrato: ContratoDeRenta,
  { politica, conCosecha }: { politica: PoliticaDeRenta; conCosecha: boolean },
): boolean {
  return contrato.formaDeRenta === 'especie_porcentaje' && politica.porcentaje === 'a_la_cosecha' && !conCosecha;
}

const sumar = (rentas: readonly RentaDelContrato[]): bigint =>
  rentas.reduce((suma, renta) => suma + cantidadEnDiezmilesimas(renta.cantidad), 0n);

/**
 * La renta del porcentaje y la de «por cosecha» solo se devengan en un ciclo. Con `a_la_cosecha` el porcentaje se
 * devenga una vez mientras el ciclo no tenga cosechas; con cosecha registrada se devenga en cada mes o corte, y el tope
 * duro (`exigirPorcentajeDentroDeLaCosecha`) cuida que el total no pase del % de lo cosechado.
 * @throws RentaRequiereCiclo si el destino es la bolsa común.
 * @throws PorcentajeYaDevengadoEnElCiclo si el ciclo ya tiene su renta en porcentaje.
 */
export function exigirCicloYUnaVezPorCiclo(
  contrato: ContratoDeRenta,
  entrada: {
    politica: PoliticaDeRenta;
    rentas: readonly RentaDelContrato[];
    cicloId: string | null;
    conCosecha: boolean;
  },
): void {
  if (!dependeDeLaCosecha(contrato)) return;
  const { rentas, cicloId } = entrada;
  if (cicloId === null) throw new RentaRequiereCiclo();
  const unaVez = seDevengaUnaVezPorCiclo(contrato, entrada);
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

export function aTexto(diezmilesimas: bigint): string {
  return `${diezmilesimas / 10000n}.${String(diezmilesimas % 10000n).padStart(4, '0')}`;
}

/** El % del contrato (dos decimales) de una cantidad en diezmilésimas. */
export function porcentajeDe(porcentaje: string, base: bigint): bigint {
  const [enteros = '0', decimales = ''] = porcentaje.split('.');
  return (base * BigInt(enteros + decimales.padEnd(2, '0').slice(0, 2))) / 10000n;
}

/**
 * Lo cosechado en las parcelas del contrato: la parte del área del ciclo en que manda durante la vida del ciclo, porque
 * las cosechas no llevan parcela. Nulo si el ciclo no tiene cosechas; sin área sembrada se toma todo.
 */
export function cosechadoEnLasParcelasDelContrato(
  cosechado: string | null,
  entrada: {
    contrato: ContratoDeRenta;
    parcelas: ReadonlyArray<{ parcelaId: string; areaSembradaCentesimas: number }>;
    /** De la siembra al cierre; sin extremo, sin límite por ese lado. */
    vida: { desde: string | null; hasta: string | null };
  },
): string | null {
  if (cosechado === null) return null;
  const total = entrada.parcelas.reduce((suma, parcela) => suma + parcela.areaSembradaCentesimas, 0);
  const delContrato = entrada.parcelas
    .filter((parcela) => mandaEnElRango(entrada.contrato, parcela.parcelaId, entrada.vida))
    .reduce((suma, parcela) => suma + parcela.areaSembradaCentesimas, 0);
  if (total === 0) return cosechado;
  return aTexto((cantidadEnDiezmilesimas(cosechado) * BigInt(delContrato)) / BigInt(total));
}

function totalConLaNueva(entrada: {
  rentas: readonly RentaDelContrato[];
  ciclo: CicloDeRenta;
  cantidad: string;
}): bigint {
  const { rentas, ciclo, cantidad } = entrada;
  return sumar(rentas.filter((renta) => renta.cicloId === ciclo.cicloId)) + cantidadEnDiezmilesimas(cantidad);
}

/**
 * Con cosecha vigente en el ciclo, la renta en porcentaje no pasa del % del contrato × lo cosechado en sus parcelas:
 * tope duro, aritmética del contrato (dictamen del contador, punto 3), solo con `a_la_cosecha`. Sin cosecha no hay de qué sacar el porcentaje y
 * rige solo el aviso contra la producción esperada.
 * @throws RentaExcedeLaCosecha si se pasa.
 */
export function exigirPorcentajeDentroDeLaCosecha(
  contrato: ContratoDeRenta,
  entrada: { politica: PoliticaDeRenta; rentas: readonly RentaDelContrato[]; ciclo: CicloDeRenta; cantidad: string },
): void {
  const { ciclo, politica } = entrada;
  if (politica.porcentaje !== 'a_la_cosecha') return;
  if (contrato.formaDeRenta !== 'especie_porcentaje' || contrato.porcentajeDeCosecha === null) return;
  if (ciclo.cosechado === null) return;
  const tope = porcentajeDe(contrato.porcentajeDeCosecha, cantidadEnDiezmilesimas(ciclo.cosechado));
  const total = totalConLaNueva(entrada);
  if (total > tope)
    throw new RentaExcedeLaCosecha({
      porcentaje: contrato.porcentajeDeCosecha,
      tope: aTexto(tope),
      total: aTexto(total),
    });
}

/**
 * Mientras el ciclo no tenga cosechas, la renta en porcentaje solo avisa si pasa del % del contrato × la producción
 * esperada del ciclo, si existe; con cosecha rige el tope duro (`exigirPorcentajeDentroDeLaCosecha`, solo con
 * `a_la_cosecha`: con `estimado_mensual_con_ajuste` el tope contra la cosecha real va en el cierre, CU-8).
 */
export function avisoDePorcentajeSobreLoEsperado(
  contrato: ContratoDeRenta,
  entrada: { rentas: readonly RentaDelContrato[]; ciclo: CicloDeRenta; cantidad: string },
): AvisoDeRenta[] {
  const { ciclo } = entrada;
  if (contrato.formaDeRenta !== 'especie_porcentaje' || contrato.porcentajeDeCosecha === null) return [];
  if (ciclo.cosechado !== null || ciclo.produccionEsperada === null) return [];
  const tope = porcentajeDe(contrato.porcentajeDeCosecha, cantidadEnDiezmilesimas(ciclo.produccionEsperada));
  const total = totalConLaNueva(entrada);
  if (total <= tope) return [];
  return [
    {
      codigo: 'renta_sobre_lo_esperado',
      mensaje: `La renta del ciclo (${aTexto(total)}) pasa de ${contrato.porcentajeDeCosecha} % de la producción esperada (${aTexto(tope)}); no podrá pasar de ese % de la cosecha real.`,
    },
  ];
}
