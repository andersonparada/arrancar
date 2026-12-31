/**
 * Cotejo de orden, recepción y factura (§8 del diseño). Todo en enteros: cantidades en diezmilésimas de la unidad en
 * que se pidió y dinero en centavos de la moneda de la orden.
 */
export const CLASES_DE_DIFERENCIA = ['precio', 'cantidad', 'sin_recibir'] as const;
export type ClaseDeDiferencia = (typeof CLASES_DE_DIFERENCIA)[number];

export type EstadoDelCotejo = 'coincide' | 'con_diferencias' | 'sin_orden' | 'no_se_pudo_comprobar';

export type MotivoSinComprobar = 'sin_precio' | 'otra_moneda' | 'por_repartir' | 'parte_sin_orden';

/** Lo que las facturas y notas vigentes dicen de una línea de orden. */
export interface Facturado {
  /** De facturas y notas de débito. */
  cantidad: bigint;
  total: bigint;
  /** De notas de crédito por cantidad que se van a reponer, y las que no. */
  devueltaConReposicion: bigint;
  devueltaSinReposicion: bigint;
  /** De todas las notas de crédito. */
  totalDeNotas: bigint;
}

export const SIN_FACTURAR: Facturado = {
  cantidad: 0n,
  total: 0n,
  devueltaConReposicion: 0n,
  devueltaSinReposicion: 0n,
  totalDeNotas: 0n,
};

const menor = (a: bigint, b: bigint) => (a < b ? a : b);
const sobra = (a: bigint, b: bigint) => (a > b ? a - b : 0n);

/** `monto` por `parte` entre `todo`, al entero más cercano. */
export const enParte = (monto: bigint, parte: bigint, todo: bigint): bigint =>
  todo === 0n ? 0n : (monto * parte + todo / 2n) / todo;

export interface EfectoDeLasNotas {
  /** Lo que sí se recibió para efectos de lo facturado. */
  recibida: bigint;
  /** Lo que la orden muestra como llegado: lo devuelto que van a reponer vuelve a quedar pendiente. */
  recibidaDeLaOrden: bigint;
  /** Lo que ya no se espera porque la nota no lo repone. */
  noEsperada: bigint;
  /** Lo facturado menos lo que quitaron las notas. */
  facturada: bigint;
}

/**
 * Una nota por cantidad primero quita lo facturado que nunca llegó; lo que pase de ahí es mercadería que regresó.
 */
export function efectoDeLasNotas(recibida: bigint, facturado: Facturado): EfectoDeLasNotas {
  const { cantidad, devueltaConReposicion: con, devueltaSinReposicion: sin } = facturado;
  const noLlegada = sobra(cantidad, recibida);
  const regresada = sobra(con + sin, noLlegada);
  const regresadaConReposicion = menor(regresada, con);
  return {
    recibida: sobra(recibida, regresada),
    recibidaDeLaOrden: sobra(recibida, regresadaConReposicion),
    noEsperada: sin,
    facturada: sobra(cantidad, con + sin),
  };
}

export interface LineaPorCotejar {
  pedida: bigint;
  /** Centavos pactados por toda la cantidad pedida; nulo sin precio pactado. */
  pactado: bigint | null;
  recibida: bigint;
  facturado: Facturado;
  /** Por qué no se puede comparar, si algo lo impide. */
  impedimento: MotivoSinComprobar | null;
}

export interface Tolerancias {
  /** En centésimas de punto: 2 % es 200. */
  porcentajeDePrecio: bigint;
  porLinea: bigint;
  porOrden: bigint;
  /** En centésimas de punto sobre lo recibido. */
  porcentajeDeCantidad: bigint;
  /** Hasta aquí la diferencia se ignora (Q1.00). */
  seIgnora: bigint;
}

export interface Diferencia {
  clase: ClaseDeDiferencia;
  monto: bigint;
}

export interface CotejoDeLinea {
  impedimento: MotivoSinComprobar | null;
  diferencias: Diferencia[];
  /** Lo cobrado de más por precio, pase o no la tolerancia: suma para el tope de la orden. */
  deMasPorPrecio: bigint;
  /** Lo que habría que pedir en nota de crédito. */
  porPedir: bigint;
  precioMenor: boolean;
}

interface DeMas {
  porCantidad: bigint;
  porPrecio: bigint;
  precioMenor: boolean;
}

/**
 * Separa lo cobrado de más entre lo que no llegó (al precio facturado) y el precio de lo que sí. Un precio menor que el
 * pactado nunca rebaja lo que no llegó; una nota por valor cubre primero el precio y lo que le sobre, lo que no llegó.
 */
function cobradoDeMas(linea: LineaPorCotejar, pactado: bigint): DeMas {
  const { recibida, facturada } = efectoDeLasNotas(linea.recibida, linea.facturado);
  const { cantidad, total, totalDeNotas, devueltaConReposicion, devueltaSinReposicion } = linea.facturado;
  const alPrecioFacturado = (parte: bigint) => enParte(total, parte, cantidad);
  const pagable = menor(facturada, recibida);
  const esperado = enParte(pactado, pagable, linea.pedida);
  const neto = sobra(total, totalDeNotas);
  const porValor = sobra(totalDeNotas, alPrecioFacturado(devueltaConReposicion + devueltaSinReposicion));
  const paraLoQueFalta = sobra(porValor, sobra(alPrecioFacturado(pagable), esperado));
  const porCantidad = menor(neto, sobra(alPrecioFacturado(sobra(facturada, recibida)), paraLoQueFalta));
  const porPrecio = sobra(sobra(neto, esperado), porCantidad);
  // Un centavo es el redondeo de repartir la factura.
  return { porCantidad, porPrecio, precioMenor: sobra(esperado, neto - porCantidad) > 1n };
}

const pasaElPrecio = (porPrecio: bigint, esperado: bigint, t: Tolerancias): boolean =>
  porPrecio > t.seIgnora && porPrecio > menor(enParte(esperado, t.porcentajeDePrecio, 10_000n), t.porLinea);

function diferenciasDe(linea: LineaPorCotejar, deMas: DeMas, t: Tolerancias): Diferencia[] {
  const { recibida, facturada } = efectoDeLasNotas(linea.recibida, linea.facturado);
  const diferencias: Diferencia[] = [];
  if (sobra(facturada, recibida) > enParte(recibida, t.porcentajeDeCantidad, 10_000n))
    diferencias.push({ clase: recibida === 0n ? 'sin_recibir' : 'cantidad', monto: deMas.porCantidad });
  const esperado = enParte(linea.pactado!, menor(facturada, recibida), linea.pedida);
  if (pasaElPrecio(deMas.porPrecio, esperado, t)) diferencias.push({ clase: 'precio', monto: deMas.porPrecio });
  return diferencias;
}

export function cotejarLinea(linea: LineaPorCotejar, tolerancias: Tolerancias): CotejoDeLinea {
  const impedimento = linea.impedimento ?? (linea.pactado === null ? 'sin_precio' : null);
  if (impedimento) return { impedimento, diferencias: [], deMasPorPrecio: 0n, porPedir: 0n, precioMenor: false };
  const deMas = cobradoDeMas(linea, linea.pactado!);
  const diferencias = diferenciasDe(linea, deMas, tolerancias);
  return {
    impedimento: null,
    diferencias,
    deMasPorPrecio: deMas.porPrecio,
    porPedir: diferencias.length > 0 ? deMas.porCantidad + deMas.porPrecio : 0n,
    precioMenor: deMas.precioMenor,
  };
}

/** La orden completa también tiene tope de lo cobrado de más por precio, aunque cada línea pase sola. */
export function excesoDeLaOrden(
  lineas: readonly CotejoDeLinea[],
  { porOrden, seIgnora }: Tolerancias,
): Diferencia | null {
  if (lineas.some((linea) => linea.diferencias.some((d) => d.clase === 'precio'))) return null;
  const monto = lineas.reduce((suma, linea) => suma + linea.deMasPorPrecio, 0n);
  return monto > porOrden && monto > seIgnora ? { clase: 'precio', monto } : null;
}

/** Con diferencias manda; si algo no se pudo revisar, nunca dice que coincide. */
export function estadoDelCotejo(diferencias: number, impedimentos: number): EstadoDelCotejo {
  if (diferencias > 0) return 'con_diferencias';
  return impedimentos > 0 ? 'no_se_pudo_comprobar' : 'coincide';
}
