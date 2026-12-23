import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { ArticuloDeRentaDistinto, type ComparacionDeArticulo } from './errores-de-renta-en-especie.js';
import type { AvisoDeRenta, PoliticaDeRenta } from './politica-de-renta.js';
import { normalizarTexto as normalizar } from './unidad-de-renta.js';
import type { RentaDelContrato } from './vida-de-renta.js';

/** La unidad de medida de un artículo de Inventarios, con su nombre y su símbolo. */
export interface UnidadDeArticulo {
  id: string;
  nombre: string;
  simbolo: string;
}

type EntradaDeArticulo = { politica: PoliticaDeRenta; rentas: readonly RentaDelContrato[]; articuloId: string } & {
  /** El artículo pactado en el contrato; nulo si no lo tiene. */
  delContrato: string | null;
};

const aviso = (mensaje: string): AvisoDeRenta[] => [{ codigo: 'articulo_de_renta_distinto', mensaje }];

const CONFIRMADO: Readonly<Record<ComparacionDeArticulo, string>> = {
  contrato: 'El artículo no es el del contrato; quedó confirmado.',
  renta_anterior: 'El artículo es distinto al de las rentas anteriores de este contrato; quedó confirmado.',
};

/** El artículo de la renta vigente más reciente; nulo si no hay ninguna. */
export const articuloDeLaUltima = (rentas: readonly RentaDelContrato[]): string | null =>
  [...rentas].sort((a, b) => b.mes.localeCompare(a.mes))[0]?.articuloId ?? null;

/** Cómo queda un artículo frente al del contrato o, si no tiene, al de su última renta. */
export type EstadoDelArticulo = 'mismo' | 'ya_entregado' | 'por_confirmar' | 'bloqueado';

interface ArticuloPorComparar {
  politica: PoliticaDeRenta;
  articuloId: string;
  delContrato: string | null;
  /** El de la última renta vigente del contrato. */
  ultimo: string | null;
}

/**
 * El artículo se compara con el del contrato; si no tiene, con el de la renta vigente más reciente. Si el distinto del
 * contrato ya fue el de la última renta, no se vuelve a preguntar.
 */
export function estadoDelArticulo({
  politica,
  articuloId,
  delContrato,
  ultimo,
}: ArticuloPorComparar): EstadoDelArticulo {
  const esperado = delContrato ?? ultimo;
  if (esperado === null || esperado === articuloId) return 'mismo';
  if (politica.articuloDistinto === 'bloquear') return 'bloqueado';
  return delContrato !== null && ultimo === articuloId ? 'ya_entregado' : 'por_confirmar';
}

/**
 * Si el artículo es distinto hay que confirmarlo (o la empresa lo bloquea). Tras confirmar un cambio, los meses
 * siguientes con el mismo artículo no lo vuelven a pedir.
 * @throws ArticuloDeRentaDistinto si es distinto y no se confirmó, o si la empresa lo bloquea.
 */
export function revisarArticuloDeRenta(entrada: EntradaDeArticulo, confirmado: boolean): AvisoDeRenta[] {
  const { rentas, delContrato } = entrada;
  const estado = estadoDelArticulo({ ...entrada, ultimo: articuloDeLaUltima(rentas) });
  if (estado === 'mismo') return [];
  if (estado === 'ya_entregado')
    return aviso('El artículo no es el del contrato, pero es el mismo de la última renta devengada.');
  const contra: ComparacionDeArticulo = delContrato === null ? 'renta_anterior' : 'contrato';
  if (estado === 'bloqueado' || !confirmado)
    throw new ArticuloDeRentaDistinto({ bloqueado: estado === 'bloqueado', contra });
  return aviso(CONFIRMADO[contra]);
}

/** Con la unidad de Inventarios en el contrato se compara su identificador; si no, el texto de la unidad. */
function esLaUnidadDelContrato(contrato: ContratoDeRenta & { unidadDeEspecie: string }, unidad: UnidadDeArticulo) {
  if (contrato.unidadDeEspecieId !== null) return unidad.id === contrato.unidadDeEspecieId;
  const delContrato = normalizar(contrato.unidadDeEspecie);
  return [unidad.nombre, unidad.simbolo].some((texto) => normalizar(texto) === delContrato);
}

/** Si la unidad del artículo no es la de la cantidad del contrato, solo se avisa. En porcentaje no se compara. */
export function avisoDeUnidadDistinta(contrato: ContratoDeRenta, unidad: UnidadDeArticulo | null): AvisoDeRenta[] {
  const { unidadDeEspecie } = contrato;
  if (unidadDeEspecie === null || unidad === null) return [];
  if (esLaUnidadDelContrato({ ...contrato, unidadDeEspecie }, unidad)) return [];
  return [
    {
      codigo: 'unidad_de_renta_distinta',
      mensaje: `El contrato dice «${unidadDeEspecie}» y el artículo se mide en «${unidad.nombre}»: revise que la cantidad esté en la unidad del contrato.`,
    },
  ];
}
