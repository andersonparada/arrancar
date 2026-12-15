import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { ArticuloDeRentaDistinto } from './errores-de-renta-en-especie.js';
import type { AvisoDeRenta, PoliticaDeRenta } from './politica-de-renta.js';
import type { RentaDelContrato } from './vida-de-renta.js';

/** La unidad de medida de un artículo de Inventarios, con su nombre y su símbolo. */
export interface UnidadDeArticulo {
  nombre: string;
  simbolo: string;
}

const normalizar = (texto: string): string => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/**
 * Si el artículo cambia respecto al de la renta vigente más reciente del contrato hay que confirmarlo (o la empresa lo bloquea).
 * @throws ArticuloDeRentaDistinto si es distinto y no se confirmó, o si la empresa lo bloquea.
 */
export function revisarArticuloDeRenta(
  entrada: { politica: PoliticaDeRenta; rentas: readonly RentaDelContrato[]; articuloId: string },
  confirmado: boolean,
): AvisoDeRenta[] {
  const { politica, rentas, articuloId } = entrada;
  const ultima = [...rentas].sort((a, b) => b.mes.localeCompare(a.mes))[0];
  if (!ultima || ultima.articuloId === articuloId) return [];
  const bloqueado = politica.articuloDistinto === 'bloquear';
  if (bloqueado || !confirmado) throw new ArticuloDeRentaDistinto({ bloqueado });
  return [
    {
      codigo: 'articulo_de_renta_distinto',
      mensaje: 'El artículo es distinto al de las rentas anteriores de este contrato; quedó confirmado.',
    },
  ];
}

/** Si la unidad del artículo no coincide con el texto de la unidad del contrato, solo se avisa. */
export function avisoDeUnidadDistinta(contrato: ContratoDeRenta, unidad: UnidadDeArticulo | null): AvisoDeRenta[] {
  if (contrato.unidadDeEspecie === null || unidad === null) return [];
  const delContrato = normalizar(contrato.unidadDeEspecie);
  if ([unidad.nombre, unidad.simbolo].some((texto) => normalizar(texto) === delContrato)) return [];
  return [
    {
      codigo: 'unidad_de_renta_distinta',
      mensaje: `El contrato dice «${contrato.unidadDeEspecie}» y el artículo se mide en «${unidad.nombre}»: revise que la cantidad esté en la unidad del contrato.`,
    },
  ];
}
