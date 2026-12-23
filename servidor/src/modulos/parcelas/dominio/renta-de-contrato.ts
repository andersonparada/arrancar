import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import {
  FORMAS_DE_RENTA,
  PERIODICIDADES_DE_RENTA,
  type ClaseDeContrato,
  type FormaDeRenta,
  type RentaDeContrato,
} from './datos-de-contrato.js';
import { RentaIncoherenteConLaClase } from './errores-de-contrato.js';

const DINERO = /^\d{1,12}(\.\d{1,2})?$/;
const CANTIDAD = /^\d{1,11}(\.\d{1,3})?$/;
const PORCENTAJE = /^\d{1,3}(\.\d{1,2})?$/;
const MONEDA = /^[A-Z]{3}$/;

/** Los datos de la renta sin nada: lo que lleva un contrato gratuito. */
export const SIN_RENTA: RentaDeContrato = {
  formaDeRenta: null,
  periodicidad: null,
  montoPorPeriodo: null,
  moneda: null,
  montoIncluyeIva: null,
  cantidadPorPeriodo: null,
  unidadDeEspecie: null,
  porcentajeDeCosecha: null,
  producto: null,
  articuloId: null,
  unidadDeEspecieId: null,
  diaDeVencimiento: null,
  mesesDeRentaAnticipada: 0,
};

/** Un texto de la renta: obligatorio, recortado y de hasta `largo` caracteres. */
function texto(valor: string | null, campo: string, largo: number): string {
  const limpio = valor?.trim() ?? '';
  if (limpio.length === 0 || limpio.length > largo) {
    throw new RentaIncoherenteConLaClase(`Escriba "${campo}" (hasta ${largo} caracteres).`);
  }
  return limpio;
}

function positivo(texto: string | null, forma: RegExp, campo: string): string {
  const limpio = texto?.trim() ?? '';
  if (!forma.test(limpio) || Number(limpio) <= 0) {
    throw new RentaIncoherenteConLaClase(`"${campo}" debe ser un número mayor que cero.`);
  }
  return limpio;
}

function rentaEnDinero(renta: RentaDeContrato): Partial<RentaDeContrato> {
  const moneda = renta.moneda?.trim().toUpperCase() ?? '';
  if (!MONEDA.test(moneda)) throw new RentaIncoherenteConLaClase('Escriba la moneda de la renta (tres letras).');
  const monto = positivo(renta.montoPorPeriodo, DINERO, 'Monto por período');
  return { montoPorPeriodo: deCentavos(aCentavos(monto)), moneda, montoIncluyeIva: renta.montoIncluyeIva ?? false };
}

function rentaEnCantidad(renta: RentaDeContrato): Partial<RentaDeContrato> {
  return {
    cantidadPorPeriodo: positivo(renta.cantidadPorPeriodo, CANTIDAD, 'Cantidad por período'),
    unidadDeEspecie: texto(renta.unidadDeEspecie, 'Unidad', 30),
    producto: texto(renta.producto, 'Producto', 80),
    articuloId: renta.articuloId,
    unidadDeEspecieId: renta.unidadDeEspecieId,
  };
}

function rentaEnPorcentaje(renta: RentaDeContrato): Partial<RentaDeContrato> {
  const porcentaje = positivo(renta.porcentajeDeCosecha, PORCENTAJE, 'Porcentaje de la cosecha');
  if (Number(porcentaje) > 100) throw new RentaIncoherenteConLaClase('El porcentaje de la cosecha no pasa de 100.');
  const producto = texto(renta.producto, 'Producto', 80);
  return { porcentajeDeCosecha: porcentaje, producto, articuloId: renta.articuloId };
}

const POR_FORMA: Record<FormaDeRenta, (renta: RentaDeContrato) => Partial<RentaDeContrato>> = {
  dinero: rentaEnDinero,
  especie_cantidad: rentaEnCantidad,
  especie_porcentaje: rentaEnPorcentaje,
};

function exigirPeriodicidadYDia(renta: RentaDeContrato): void {
  if (!renta.periodicidad || !PERIODICIDADES_DE_RENTA.includes(renta.periodicidad)) {
    throw new RentaIncoherenteConLaClase('Elija cada cuánto se paga la renta.');
  }
  const dia = renta.diaDeVencimiento;
  if (dia !== null && (!Number.isInteger(dia) || dia < 1 || dia > 31)) {
    throw new RentaIncoherenteConLaClase('El día de vencimiento va de 1 a 31.');
  }
}

/**
 * La renta limpia y coherente con la clase: el comodato no lleva; el arrendamiento y la aparcería sí la necesitan; el
 * usufructo y «otro» pueden llevarla o no. Con renta, solo los campos de su forma; sin ella, todo nulo.
 * @throws RentaIncoherenteConLaClase si falta algo, sobra algo o un valor no sirve.
 */
export function rentaValida(clase: ClaseDeContrato, renta: RentaDeContrato): RentaDeContrato {
  const { formaDeRenta } = renta;
  if (formaDeRenta === null) return rentaSinForma(clase, renta);
  if (clase === 'comodato') throw new RentaIncoherenteConLaClase('El comodato es gratuito: no lleva renta.');
  if (!FORMAS_DE_RENTA.includes(formaDeRenta)) throw new RentaIncoherenteConLaClase('La forma de renta no es válida.');
  exigirPeriodicidadYDia(renta);
  const meses = renta.mesesDeRentaAnticipada;
  if (!Number.isInteger(meses) || meses < 0 || meses > 600) {
    throw new RentaIncoherenteConLaClase('Los meses de renta anticipada son un número entero de 0 en adelante.');
  }
  return {
    ...SIN_RENTA,
    formaDeRenta,
    periodicidad: renta.periodicidad,
    diaDeVencimiento: renta.diaDeVencimiento,
    mesesDeRentaAnticipada: meses,
    ...POR_FORMA[formaDeRenta](renta),
  };
}

function rentaSinForma(clase: ClaseDeContrato, renta: RentaDeContrato): RentaDeContrato {
  if (clase === 'arrendamiento' || clase === 'aparceria') {
    throw new RentaIncoherenteConLaClase('Escriba la renta: un arrendamiento o una aparcería la necesita.');
  }
  if (renta.periodicidad !== null || renta.mesesDeRentaAnticipada !== 0 || renta.producto !== null) {
    throw new RentaIncoherenteConLaClase('Sin forma de renta no se escriben períodos, anticipos ni productos.');
  }
  return { ...SIN_RENTA };
}
