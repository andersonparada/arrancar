import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { ContratoSinRentaEnEspecie, RentaFueraDelContrato } from './errores-de-renta-en-especie.js';

/** Dónde se quiere devengar: la localidad y, si hay ciclo, las parcelas que ocupa. */
export interface DestinoDeRenta {
  localidadId: string;
  /** Las parcelas del ciclo; nulo si va a la bolsa común. */
  parcelasDelCiclo: readonly string[] | null;
}

const FORMAS_EN_ESPECIE = ['especie_cantidad', 'especie_porcentaje'];

function exigirContratoEnEspecie(contrato: ContratoDeRenta, mes: string): void {
  if (contrato.lado !== 'recibido') throw new ContratoSinRentaEnEspecie('la empresa debe ser quien recibe la tierra');
  if (contrato.estado === 'anulado') throw new ContratoSinRentaEnEspecie('el contrato está anulado');
  if (contrato.formaDeRenta === null || !FORMAS_EN_ESPECIE.includes(contrato.formaDeRenta))
    throw new ContratoSinRentaEnEspecie('su renta no se paga en especie');
  const mesDelContrato = mes.slice(0, 7);
  if (
    contrato.fechaDeInicio.slice(0, 7) > mesDelContrato ||
    (contrato.fechaDeFin ?? '9999').slice(0, 7) < mesDelContrato
  )
    throw new ContratoSinRentaEnEspecie('no estaba vigente en ese mes');
}

/**
 * El contrato sirve para devengar la renta de un mes en el destino: lo recibe la empresa, se paga en especie, estaba
 * vigente ese mes, y el ciclo (si lo hay) ocupa una parcela suya. La localidad la obliga además la llave de la tabla.
 * @throws ContratoSinRentaEnEspecie o RentaFueraDelContrato si no sirve.
 */
export function exigirContratoDeRenta(
  contrato: ContratoDeRenta,
  entrada: { mes: string; destino: DestinoDeRenta },
): void {
  exigirContratoEnEspecie(contrato, entrada.mes);
  const { localidadId, parcelasDelCiclo } = entrada.destino;
  if (contrato.localidadId !== localidadId) throw new RentaFueraDelContrato('es de otra localidad');
  if (parcelasDelCiclo !== null && !parcelasDelCiclo.some((parcela) => contrato.parcelaIds.includes(parcela)))
    throw new RentaFueraDelContrato('el ciclo no ocupa ninguna de las parcelas del contrato');
}
