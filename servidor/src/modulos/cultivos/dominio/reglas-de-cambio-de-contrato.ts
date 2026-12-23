import { contratoCubreAlguna } from './cobertura-de-contrato.js';
import type { ContratoQueQuedara } from '../../core/contratos/parcelas.contratos.js';
import { ContratoConRentaDevengada, UnidadDeRentaPorConfirmar } from './errores-de-renta-en-especie.js';
import { periodicidadConTope, periodoDeRenta } from './periodo-de-renta.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';
import { compararUnidades, type UnidadPactada } from './unidad-de-renta.js';

/** Una renta en especie vigente de un contrato: el mes (día 1), la cantidad y las parcelas de su ciclo (vacío en la bolsa). */
export interface RentaVigenteDeContrato {
  mes: string;
  cantidad: string;
  cicloId: string | null;
  parcelasDelCiclo: string[];
  /** La unidad en que se devengó: su texto y, si se guardó, la de Inventarios. */
  unidad: string;
  unidadId: string | null;
  /** La unidad base de su artículo: con ella se compara si el contrato queda en porcentaje. */
  unidadBaseId: string;
  /**
   * La devengó el cierre de un ciclo (ajuste positivo). Cuenta para la unidad, la forma, las parcelas y la anulación,
   * pero no para la vigencia ni para el tope: un ciclo puede cerrarse después de vencido el contrato.
   */
  delCierre: boolean;
}

/** El nombre y el símbolo de las unidades de Inventarios que se comparan, por identificador. */
export type NombresDeUnidades = ReadonlyMap<string, { nombre: string; simbolo: string }>;

const FORMAS_EN_ESPECIE = ['especie_cantidad', 'especie_porcentaje'];

function contratoSiguePagandoEnEspecie(quedara: ContratoQueQuedara): boolean {
  return (
    quedara.clase !== 'aparceria' && quedara.formaDeRenta !== null && FORMAS_EN_ESPECIE.includes(quedara.formaDeRenta)
  );
}

function mesFueraDelContrato(renta: RentaVigenteDeContrato, quedara: ContratoQueQuedara): boolean {
  const mes = renta.mes.slice(0, 7);
  return quedara.fechaDeInicio.slice(0, 7) > mes || (quedara.ultimoDia !== null && quedara.ultimoDia.slice(0, 7) < mes);
}

function cicloSinParcelasDelContrato(renta: RentaVigenteDeContrato, quedara: ContratoQueQuedara): boolean {
  return renta.cicloId !== null && !contratoCubreAlguna(quedara, renta.parcelasDelCiclo);
}

function pasaDeLoPactado(rentas: readonly RentaVigenteDeContrato[], quedara: ContratoQueQuedara): boolean {
  if (quedara.formaDeRenta !== 'especie_cantidad' || quedara.cantidadPorPeriodo === null) return false;
  if (!periodicidadConTope(quedara.periodicidad)) return false;
  const pactada = cantidadEnDiezmilesimas(quedara.cantidadPorPeriodo);
  const porPeriodo = new Map<string, bigint>();
  for (const renta of rentas) {
    const { desde } = periodoDeRenta(quedara, renta.mes);
    porPeriodo.set(desde, (porPeriodo.get(desde) ?? 0n) + cantidadEnDiezmilesimas(renta.cantidad));
  }
  return [...porPeriodo.values()].some((total) => total > pactada);
}

function textosDe(unidades: NombresDeUnidades, { id, texto }: { id: string | null; texto: string | null }): string[] {
  const unidad = id === null ? undefined : unidades.get(id);
  return [texto, unidad?.nombre, unidad?.simbolo].filter((valor) => !!valor) as string[];
}

/** Las dos unidades que se comparan de una renta: la suya y la que tendrá la cantidad del contrato. */
function lasDosUnidades(
  renta: RentaVigenteDeContrato,
  { quedara, unidades }: { quedara: ContratoQueQuedara; unidades: NombresDeUnidades },
): { devengada: UnidadPactada; pactada: UnidadPactada } {
  const enPorcentaje = quedara.formaDeRenta === 'especie_porcentaje';
  const id = enPorcentaje ? renta.unidadBaseId : (quedara.nuevaUnidad?.id ?? null);
  const texto = enPorcentaje ? null : (quedara.nuevaUnidad?.texto ?? null);
  return {
    devengada: { id: renta.unidadId, textos: textosDe(unidades, { id: renta.unidadId, texto: renta.unidad }) },
    pactada: { id, textos: textosDe(unidades, { id, texto }) },
  };
}

/**
 * La unidad es parte del precio pactado: la que tendrá el contrato se compara con la de cada renta vigente.
 * @throws ContratoConRentaDevengada si alguna es otra unidad.
 * @throws UnidadDeRentaPorConfirmar si solo el texto no permite saberlo y no se confirmó.
 */
function exigirMismaUnidad(
  rentas: readonly RentaVigenteDeContrato[],
  entrada: { quedara: ContratoQueQuedara; unidades: NombresDeUnidades },
): void {
  const { nuevaUnidad } = entrada.quedara;
  if (nuevaUnidad === null) return;
  const comparadas = rentas.map((renta) => {
    const { devengada, pactada } = lasDosUnidades(renta, entrada);
    return { renta, pactada, resultado: compararUnidades(devengada, pactada) };
  });
  const distintas = comparadas.filter(({ resultado }) => resultado === 'distinta');
  // La del cierre manda: reabrir el ciclo es lo primero que hay que hacer.
  const distinta = distintas.find(({ renta }) => renta.delCierre) ?? distintas[0];
  if (distinta) throw new ContratoConRentaDevengada(distinta.renta.unidad, distinta.renta.delCierre);
  const dudosa = comparadas.find(({ resultado }) => resultado === 'por_confirmar');
  if (dudosa && !nuevaUnidad.confirmada)
    throw new UnidadDeRentaPorConfirmar({ devengada: dudosa.renta.unidad, pactada: dudosa.pactada.textos[0] ?? '' });
}

/**
 * Anular, terminar o editar un contrato no puede dejar renta en especie vigente sin sustento: sigue siendo en especie y
 * no es aparcería, la cantidad sigue en la misma unidad, cada mes cae dentro de su vigencia, no pasa de lo pactado por
 * período de su periodicidad y cada ciclo conserva una parcela del contrato. Cuenta también lo que devengó un cierre.
 * `quedara` nulo (anulación) rechaza cualquier renta vigente.
 * @throws ContratoConRentaDevengada si alguna renta vigente quedaría afectada.
 * @throws UnidadDeRentaPorConfirmar si hay que confirmar que la unidad es la misma.
 */
export function exigirRentaSinAfectar(
  rentas: readonly RentaVigenteDeContrato[],
  quedara: ContratoQueQuedara | null,
  unidades: NombresDeUnidades = new Map(),
): void {
  if (rentas.length === 0) return;
  if (quedara === null || !contratoSiguePagandoEnEspecie(quedara)) throw new ContratoConRentaDevengada();
  exigirMismaUnidad(rentas, { quedara, unidades });
  const porMes = rentas.filter((renta) => !renta.delCierre);
  const afectada =
    porMes.some((renta) => mesFueraDelContrato(renta, quedara)) ||
    rentas.some((renta) => cicloSinParcelasDelContrato(renta, quedara)) ||
    pasaDeLoPactado(porMes, quedara);
  if (afectada) throw new ContratoConRentaDevengada();
}
