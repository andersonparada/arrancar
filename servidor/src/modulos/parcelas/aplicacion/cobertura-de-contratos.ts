import type { CubiertaDeParcela } from '../../core/contratos/parcelas.contratos.js';
import {
  lineaDe,
  tramosDeLaParcela,
  type ContratoDeLaRama,
  type MadresDeParcelas,
} from '../dominio/contratos-de-la-rama.js';
import { ultimoDiaDelContrato } from '../dominio/vigencia-de-contrato.js';
import type { ContratoDto } from './dto/contrato.dto.js';
import type { ConsultasContratos } from './puertos/contratos.js';
import type { LecturaDeRamas, NodoDeRamaDeParcelas } from './puertos/ramas-de-parcelas.js';

export interface DependenciasDeCobertura {
  consultasDeContratos: Pick<ConsultasContratos, 'recibidosSobre'>;
  ramas: LecturaDeRamas;
}

/** Las parcelas de los árboles pedidos y los contratos recibidos que pueden mandar en las parcelas pedidas. */
export interface Cobertura {
  /** Los árboles de las pedidas y de todas las parcelas de esos contratos. */
  arbol: NodoDeRamaDeParcelas[];
  madres: MadresDeParcelas;
  contratos: ContratoDto[];
  deLaRama: ContratoDeLaRama[];
}

export function esEnEspecie(contrato: Pick<ContratoDto, 'clase' | 'formaDeRenta'>): boolean {
  return (
    contrato.clase !== 'aparceria' &&
    (contrato.formaDeRenta === 'especie_cantidad' || contrato.formaDeRenta === 'especie_porcentaje')
  );
}

export function aContratoDeLaRama(contrato: ContratoDto): ContratoDeLaRama {
  return {
    contratoId: contrato.id,
    numero: contrato.numero,
    enEspecie: esEnEspecie(contrato),
    desde: contrato.fechaDeInicio,
    hasta: ultimoDiaDelContrato(contrato),
    parcelas: contrato.parcelas.map(({ parcelaId, superficieM2 }) => ({ parcelaId, completa: superficieM2 === null })),
  };
}

export const madresDe = (arbol: readonly NodoDeRamaDeParcelas[]): MadresDeParcelas =>
  new Map(arbol.map(({ parcelaId, madreId }) => [parcelaId, madreId]));

/**
 * Lee lo necesario para saber qué contrato manda en las parcelas: sus ancestros y los contratos recibidos sobre ellas
 * y sobre ellos. La superficie de cada parcela del árbol es la que regía en `fecha`.
 */
export async function coberturaDe(
  { consultasDeContratos, ramas }: DependenciasDeCobertura,
  parcelaIds: readonly string[],
  fecha: string,
): Promise<Cobertura> {
  const propio = await ramas.de(parcelaIds, fecha);
  const lineas = parcelaIds.flatMap((id) => lineaDe(id, madresDe(propio)));
  const contratos = await consultasDeContratos.recibidosSobre([...new Set(lineas)]);
  const deEllos = contratos.flatMap((contrato) => contrato.parcelas.map(({ parcelaId }) => parcelaId));
  const arbol = await ramas.de([...new Set([...parcelaIds, ...deEllos])], fecha);
  return { arbol, madres: madresDe(arbol), contratos, deLaRama: contratos.map(aContratoDeLaRama) };
}

/** De cada contrato, los días en que manda en cada una de las parcelas pedidas. */
export function cubiertasPorContrato(
  cobertura: Cobertura,
  parcelaIds: readonly string[],
): Map<string, CubiertaDeParcela[]> {
  const porContrato = new Map<string, CubiertaDeParcela[]>();
  for (const parcelaId of parcelaIds) {
    for (const tramo of tramosDeLaParcela(parcelaId, cobertura.madres, cobertura.deLaRama)) {
      const { contratoId, desde, hasta } = tramo;
      porContrato.set(contratoId, [...(porContrato.get(contratoId) ?? []), { parcelaId, desde, hasta }]);
    }
  }
  return porContrato;
}
