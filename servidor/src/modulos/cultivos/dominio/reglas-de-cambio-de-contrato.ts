import type { ContratoQueQuedara } from '../../core/contratos/parcelas.contratos.js';
import { ContratoConRentaDevengada } from './errores-de-renta-en-especie.js';
import { periodicidadConTope, periodoDeRenta } from './periodo-de-renta.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Una renta en especie vigente de un contrato: el mes (día 1), la cantidad y las parcelas de su ciclo (vacío en la bolsa). */
export interface RentaVigenteDeContrato {
  mes: string;
  cantidad: string;
  cicloId: string | null;
  parcelasDelCiclo: string[];
}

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
  return renta.cicloId !== null && !renta.parcelasDelCiclo.some((parcela) => quedara.parcelaIds.includes(parcela));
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

/**
 * Anular, terminar o editar un contrato no puede dejar renta en especie vigente sin sustento: sigue siendo en especie y
 * no es aparcería, no cambia de unidad de Inventarios, cada mes cae dentro de su vigencia, no pasa de lo pactado por período de su periodicidad y cada ciclo conserva una parcela del contrato.
 * `quedara` nulo (anulación) rechaza cualquier renta vigente.
 * @throws ContratoConRentaDevengada si alguna renta vigente quedaría afectada.
 */
export function exigirRentaSinAfectar(
  rentas: readonly RentaVigenteDeContrato[],
  quedara: ContratoQueQuedara | null,
): void {
  if (rentas.length === 0) return;
  const afectada =
    quedara === null ||
    quedara.cambiaLaUnidad ||
    !contratoSiguePagandoEnEspecie(quedara) ||
    rentas.some((renta) => mesFueraDelContrato(renta, quedara) || cicloSinParcelasDelContrato(renta, quedara)) ||
    pasaDeLoPactado(rentas, quedara);
  if (afectada) throw new ContratoConRentaDevengada();
}
