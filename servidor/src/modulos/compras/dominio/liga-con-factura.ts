import { aDiezmilesimas } from './cantidades.js';
import { enParte } from './cotejo.js';
import { OrdenInvalida, OrdenNoEditable } from './errores.js';

/** Lo que el usuario dice de una parte de una línea de la factura. */
export interface ParteSolicitada {
  lineaDeDocumentoId: string;
  lineaDeOrdenId: string;
  /** En la unidad de la orden; cero en una nota por precio. */
  cantidad: string;
  /** Con IVA, en la moneda del documento; sin él se reparte lo que queda de la línea según la cantidad. */
  total: string | null;
  repone: boolean | null;
}

/** La línea del libro con lo que todavía no está ligado, en centavos. */
export interface LineaDisponible {
  total: bigint;
  costo: bigint;
  totalEnMoneda: bigint | null;
  ligado: { total: bigint; costo: bigint; totalEnMoneda: bigint };
}

export interface MontosDeLaParte {
  total: bigint;
  costo: bigint;
  totalEnMoneda: bigint | null;
}

export const aCentavos = (texto: string): bigint => {
  const [enteros = '0', fraccion = ''] = texto.split('.');
  return BigInt(enteros + fraccion.padEnd(2, '0').slice(0, 2));
};

export const deCentavos = (centavos: bigint): string => {
  const texto = centavos.toString().padStart(3, '0');
  return `${texto.slice(0, -2)}.${texto.slice(-2)}`;
};

/** El mensaje no lleva montos: lo ya ligado puede ser de una orden que quien liga no alcanza. */
const NO_CABE = 'Parte de esta línea ya está ligada: no cabe ese monto.';

/** El total y lo que falta ligar de una línea, en la moneda del documento. */
export function enLaMonedaDelDocumento(
  { total, totalEnMoneda }: Pick<LineaDisponible, 'total' | 'totalEnMoneda'>,
  ligado?: Pick<LineaDisponible['ligado'], 'total' | 'totalEnMoneda'>,
): { total: bigint; libre: bigint } {
  const todo = totalEnMoneda ?? total;
  const ya = totalEnMoneda === null ? ligado?.total : ligado?.totalEnMoneda;
  return { total: todo, libre: todo - (ya ?? 0n) };
}

/**
 * Los quetzales de cada parte escrita en la moneda del documento, en proporción a la línea. Cuando las partes cierran la
 * línea, la última se lleva lo que falta en quetzales.
 */
function enQuetzales(linea: LineaDisponible, montos: readonly bigint[]): bigint[] {
  if (linea.totalEnMoneda === null) return [...montos];
  const { total: todo, libre } = enLaMonedaDelDocumento(linea, linea.ligado);
  const cierra = montos.reduce((a, b) => a + b, 0n) === libre;
  let falta = linea.total - linea.ligado.total;
  return montos.map((monto, i) => {
    const proporcional = enParte(linea.total, monto, todo);
    const total = (cierra && i === montos.length - 1) || proporcional > falta ? falta : proporcional;
    falta -= total;
    return total;
  });
}

/**
 * El costo de cada parte, por acumulado: lo que toca a todo lo ligado hasta ella menos lo ya repartido, para que el
 * redondeo de varias partes no se pase ni deje centavos. La que cierra la línea se lleva el costo que falta.
 */
function costosDe(linea: LineaDisponible, totales: readonly bigint[]): bigint[] {
  let { total: acumulado, costo: repartido } = linea.ligado;
  return totales.map((total) => {
    acumulado += total;
    const hastaAqui = acumulado === linea.total ? linea.costo : enParte(linea.costo, acumulado, linea.total);
    // Al desligar pueden quedar centavos sueltos: la parte no baja de cero ni cuesta más que su total.
    const costo = entre(0n, hastaAqui - repartido, total);
    repartido += costo;
    return costo;
  });
}

const entre = (minimo: bigint, valor: bigint, maximo: bigint): bigint =>
  valor < minimo ? minimo : valor > maximo ? maximo : valor;

/**
 * Los montos de cada parte de una misma línea del libro. Lo que no dice su total se reparte lo que queda según la
 * cantidad (la última se lleva el resto); nunca se pasa de la línea.
 * @throws OrdenInvalida, OrdenNoEditable.
 */
export function repartirLinea(linea: LineaDisponible, partes: readonly ParteSolicitada[]): MontosDeLaParte[] {
  const { libre } = enLaMonedaDelDocumento(linea, linea.ligado);
  if (libre <= 0n || linea.total <= linea.ligado.total)
    throw new OrdenNoEditable('Esta línea de la factura ya está ligada.');
  const montos = totalesDe(libre, partes);
  if (montos.some((monto) => monto <= 0n)) throw new OrdenInvalida('Cada cosa ligada lleva un monto mayor que cero.');
  if (montos.reduce((a, b) => a + b, 0n) > libre) throw new OrdenNoEditable(NO_CABE);
  const totales = enQuetzales(linea, montos);
  const costos = costosDe(linea, totales);
  return totales.map((total, i) => ({
    total,
    costo: costos[i]!,
    totalEnMoneda: linea.totalEnMoneda === null ? null : montos[i]!,
  }));
}

function totalesDe(libre: bigint, partes: readonly ParteSolicitada[]): bigint[] {
  const escritos = partes.map((parte) => (parte.total === null ? null : aCentavos(parte.total)));
  const porRepartir = libre - escritos.reduce<bigint>((suma, total) => suma + (total ?? 0n), 0n);
  const cantidades = partes.map((parte, i) => (escritos[i] === null ? aDiezmilesimas(parte.cantidad) : 0n));
  const todas = cantidades.reduce((a, b) => a + b, 0n);
  const sinTotal = escritos.filter((total) => total === null).length;
  if (sinTotal > 1 && todas === 0n) throw new OrdenInvalida('Escriba cuánto corresponde a cada cosa.');
  const ultimo = escritos.lastIndexOf(null);
  let repartido = 0n;
  return escritos.map((escrito, i) => {
    if (escrito !== null) return escrito;
    const total = i === ultimo ? porRepartir - repartido : enParte(porRepartir, cantidades[i]!, todas);
    repartido += total;
    return total;
  });
}

const DE_COBRO = ['factura', 'factura_especial', 'recibo', 'nota_de_debito'];

/** Suma lo que cobra una factura y resta lo que devuelve una nota de crédito. */
export const signoDe = (tipo: string): 1 | -1 => (tipo === 'nota_de_credito' ? -1 : 1);

export const cobra = (tipo: string): boolean => DE_COBRO.includes(tipo) || tipo.startsWith('factura_');

/**
 * La cantidad y la reposición que admite cada clase de documento.
 * @throws OrdenInvalida.
 */
export function exigirCantidadYReposicion(tipo: string, { cantidad, repone }: ParteSolicitada): boolean | null {
  const escrita = aDiezmilesimas(cantidad);
  if (escrita < 0n) throw new OrdenInvalida('La cantidad no puede ser negativa.');
  const esNota = tipo === 'nota_de_credito' || tipo === 'nota_de_debito';
  if (!esNota && escrita === 0n) throw new OrdenInvalida('Escriba cuánto cobra la factura de cada cosa.');
  if (tipo !== 'nota_de_credito' || escrita === 0n) return null;
  if (repone === null) throw new OrdenInvalida('Diga si se lo van a reponer.');
  return repone;
}
