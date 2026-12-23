import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import {
  CicloConRentaEnEspecie,
  ContratoSinRentaEnEspecie,
  RentaExcedeLoPactado,
  RentaFueraDelContrato,
} from './errores-de-renta-en-especie.js';
import { periodicidadConTope } from './periodo-de-renta.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';
import { tieneTierraDe } from './tierra-del-contrato.js';

/** Dónde se quiere devengar: la localidad y, si hay ciclo, las parcelas que ocupa. */
export interface DestinoDeRenta {
  localidadId: string;
  /** Las parcelas del ciclo; nulo si va a la bolsa común. */
  parcelasDelCiclo: readonly string[] | null;
}

const FORMAS_EN_ESPECIE = ['especie_cantidad', 'especie_porcentaje'];

function exigirContratoEnEspecie(contrato: ContratoDeRenta, mes: string): void {
  if (contrato.lado !== 'recibido') throw new ContratoSinRentaEnEspecie('la empresa debe ser quien recibe la tierra');
  if (contrato.clase === 'aparceria')
    throw new ContratoSinRentaEnEspecie('en la aparcería la parte del dueño no se devenga como costo');
  if (contrato.estado === 'anulado') throw new ContratoSinRentaEnEspecie('el contrato está anulado');
  if (contrato.formaDeRenta === null || !FORMAS_EN_ESPECIE.includes(contrato.formaDeRenta))
    throw new ContratoSinRentaEnEspecie('su renta no se paga en especie');
  const mesDelContrato = mes.slice(0, 7);
  if (contrato.fechaDeInicio.slice(0, 7) > mesDelContrato || finEfectivo(contrato).slice(0, 7) < mesDelContrato)
    throw new ContratoSinRentaEnEspecie('no estaba vigente en ese mes');
}

/**
 * El último día en que rigió, con la regla de Parcelas: la terminación anticipada manda; sin ella, la prórroga automática
 * deja el contrato rigiendo mientras esté vigente (sin fin) y, si no, rige su fin pactado.
 */
export function finEfectivo(contrato: ContratoDeRenta): string {
  if (contrato.fechaDeTerminacion !== null) return contrato.fechaDeTerminacion;
  if (contrato.prorrogaAutomatica) return '9999-12-31';
  return contrato.fechaDeFin ?? '9999-12-31';
}

/**
 * El contrato sirve para devengar la renta de un mes en el destino: lo recibe la empresa, se paga en especie, estaba
 * vigente ese mes, y el ciclo (si lo hay) ocupa una parcela suya o una división de ella. La localidad la obliga además la llave de la tabla.
 * @throws ContratoSinRentaEnEspecie o RentaFueraDelContrato si no sirve.
 */
export function exigirContratoDeRenta(
  contrato: ContratoDeRenta,
  entrada: { mes: string; destino: DestinoDeRenta },
): void {
  exigirContratoEnEspecie(contrato, entrada.mes);
  const { localidadId, parcelasDelCiclo } = entrada.destino;
  if (contrato.localidadId !== localidadId) throw new RentaFueraDelContrato('es de otra localidad');
  if (parcelasDelCiclo !== null && !tieneTierraDe(contrato, parcelasDelCiclo))
    throw new RentaFueraDelContrato('el ciclo no ocupa ninguna de las parcelas del contrato');
}

/**
 * Un ciclo con renta de un contrato debe conservar alguna de las parcelas de ese contrato.
 * @throws CicloConRentaEnEspecie si ninguna de las parcelas que quedan es del contrato.
 */
export function exigirParcelaDelContrato(contrato: ContratoDeRenta, parcelasQueQuedan: readonly string[]): void {
  if (!tieneTierraDe(contrato, parcelasQueQuedan)) throw new CicloConRentaEnEspecie();
}

/**
 * Con renta en cantidad, lo devengado en el período de su periodicidad (mensual, anual, por cosecha…) entre todos los destinos (ciclos y bolsa) más lo nuevo no pasa de lo que
 * el contrato pacta por período. El porcentaje y `por_cosecha` no se topan por mes: dependen de la cosecha y tienen su tope
 * propio (`reglas-de-renta-por-cosecha.ts`). `yaDevengada` es la suma del período (`periodoDeRenta`).
 * @throws RentaExcedeLoPactado si se pasa.
 */
export function exigirDentroDeLoPactado(
  contrato: ContratoDeRenta,
  entrada: { yaDevengada: string; cantidad: string },
): void {
  if (contrato.formaDeRenta !== 'especie_cantidad' || contrato.cantidadPorPeriodo === null) return;
  if (!periodicidadConTope(contrato.periodicidad)) return;
  const total = cantidadEnDiezmilesimas(entrada.yaDevengada) + cantidadEnDiezmilesimas(entrada.cantidad);
  if (total > cantidadEnDiezmilesimas(contrato.cantidadPorPeriodo))
    throw new RentaExcedeLoPactado({ pactada: contrato.cantidadPorPeriodo, devengada: entrada.yaDevengada });
}
