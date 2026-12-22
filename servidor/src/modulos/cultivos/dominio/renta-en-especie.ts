import { AsignacionInvalida } from './errores-de-asignaciones.js';

/** Lo que se sabe de una renta en especie devengada: el contrato, el mes, lo pactado y su valor de mercado. */
export interface RentaEnEspecie {
  contratoId: string;
  /** Primer día del mes que se devenga. */
  mes: string;
  /** Cantidad en la unidad del contrato, hasta 4 decimales. */
  cantidad: string;
  /** El artículo del producto (el que se entrega: maíz, por ejemplo). */
  articuloId: string;
  /** Valor de mercado de una unidad, en quetzales con hasta 6 decimales. */
  valorUnitario: string;
  /** El tercero (de la cuenta) que recibe la renta: la contraparte del contrato; nulo en rentas anteriores a este dato. */
  arrendadorTerceroId: string | null;
}

/** Lo que cabe en `numeric(14,4)` y en `numeric(15,6)`: dígitos enteros y decimales. */
const CANTIDAD = { enteros: 10, escala: 4, nombre: 'La cantidad' };
const VALOR = { enteros: 9, escala: 6, nombre: 'El valor unitario' };
const ESCALA_DE_CANTIDAD = CANTIDAD.escala;
const ESCALA_DEL_VALOR = VALOR.escala;

function aEscala(texto: string, formato: typeof CANTIDAD): bigint {
  const { enteros: digitos, escala, nombre } = formato;
  const forma = new RegExp(`^\\d{1,${digitos}}(\\.\\d{1,${escala}})?$`);
  if (!forma.test(texto)) throw new AsignacionInvalida(`${nombre} debe ser un número con hasta ${escala} decimales.`);
  const [enteros = '0', decimales = ''] = texto.split('.');
  return BigInt(enteros + decimales.padEnd(escala, '0'));
}

/**
 * El monto devengado en centavos: cantidad × valor unitario, redondeado al centavo (mitad hacia arriba) con enteros, sin
 * punto flotante.
 * @throws AsignacionInvalida si algún dato no es un número válido o el monto no llega a un centavo.
 */
export function montoDeRentaEnCentavos(cantidad: string, valorUnitario: string): number {
  const cantidadEscalada = aEscala(cantidad, CANTIDAD);
  const valorEscalado = aEscala(valorUnitario, VALOR);
  const divisor = 10n ** BigInt(ESCALA_DE_CANTIDAD + ESCALA_DEL_VALOR - 2);
  const centavos = (cantidadEscalada * valorEscalado + divisor / 2n) / divisor;
  if (centavos <= 0n) throw new AsignacionInvalida('El monto de la renta debe ser de al menos un centavo.');
  if (centavos > 99_999_999_999_999n) throw new AsignacionInvalida('El monto de la renta es demasiado grande.');
  return Number(centavos);
}

/** La cantidad en diezmilésimas, para sumar y comparar con enteros. @throws AsignacionInvalida si no es un número válido. */
export function cantidadEnDiezmilesimas(cantidad: string): bigint {
  return aEscala(cantidad, CANTIDAD);
}

/**
 * Solo se devenga un mes que ya empezó: el costo es lo que ya pasó, no lo que se espera.
 * @throws AsignacionInvalida si el mes es posterior al mes en curso.
 */
export function exigirMesYaEmpezado(mes: string, hoy: string): void {
  if (mes.slice(0, 7) > hoy.slice(0, 7))
    throw new AsignacionInvalida('No se puede devengar la renta de un mes que todavía no empieza.');
}

/** El primer día del mes de una fecha `AAAA-MM-DD`. */
export function primerDiaDelMes(fecha: string): string {
  return `${fecha.slice(0, 7)}-01`;
}

/** @throws AsignacionInvalida si el mes no es el día 1 de un mes real, falta el contrato o el artículo, o los números no sirven. */
export function exigirRentaValida(renta: RentaEnEspecie): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(renta.mes))
    throw new AsignacionInvalida('El mes de la renta debe ser el primer día de un mes.');
  if (!renta.contratoId || !renta.articuloId) throw new AsignacionInvalida('La renta lleva contrato y artículo.');
  montoDeRentaEnCentavos(renta.cantidad, renta.valorUnitario);
}
