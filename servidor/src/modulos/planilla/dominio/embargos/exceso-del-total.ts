/**
 * Lo que de una orden pasa del total ordenado **además** de lo que cada línea ya recorta por cuota o por límite (§43.18).
 * Se reparte sobre lo que a cada línea le corresponde, primero en lo que sigue sin entregar.
 */
import { desdeLoReciente } from './reparto-de-lo-retenido.js';
import type { LineaRetenida } from './retencion.js';

export interface LineaPorTopar {
  linea: LineaRetenida;
  /** Lo que le tocaba a la orden en ese recibo; nulo si no se puede medir, y entonces cuenta todo. */
  correcto: number | null;
}

export interface ExcesoDelTotal {
  /** Lo que a cada línea se le quita de lo correcto. */
  exceso: ReadonlyMap<string, number>;
  /**
   * De lo ya entregado de más en unas líneas, lo que el total obliga a descontar de lo que falta entregar en otras: con
   * ello no se le debe nada al trabajador.
   */
  compensado: number;
}

interface Cuenta {
  linea: LineaRetenida;
  /** Lo que la línea todavía tiene para la orden. */
  neto: number;
  debido: number;
  /** Lo que ya salió o está comprometido con quien cobra. */
  entregado: number;
}

/** Lo que ya salió o está comprometido con quien cobra. */
export const comprometido = ({ pagadoLibre, pagadoLiberado, reasignado, liberable }: LineaRetenida): number =>
  pagadoLibre + pagadoLiberado - reasignado + liberable;

function cuentaDe({ linea, correcto }: LineaPorTopar): Cuenta {
  const neto = Math.max(0, linea.monto - linea.devuelto - linea.reasignado);
  const debido = Math.min(correcto ?? neto, neto);
  return { linea, neto, debido, entregado: Math.min(neto, Math.max(0, comprometido(linea))) };
}

const sumaDe = (cuentas: readonly Cuenta[], valor: (cuenta: Cuenta) => number): number =>
  cuentas.reduce((suma, cuenta) => suma + valor(cuenta), 0);

/** `sobreElTotal`: lo retenido y no devuelto, con la cadena y los abonos, menos el total ordenado. */
export function excesoDelTotal(lineas: readonly LineaPorTopar[], sobreElTotal: number): ExcesoDelTotal {
  const cuentas = lineas.map(cuentaDe);
  const porId = new Map(cuentas.map((cuenta) => [cuenta.linea.lineaId, cuenta]));
  const repartir = (total: number, tope: (cuenta: Cuenta) => number) =>
    desdeLoReciente(
      cuentas.map(({ linea }) => linea),
      total,
      ({ lineaId }) => tope(porId.get(lineaId)!),
    );
  // Lo que pasa del total con lo que de verdad va a recibir quien cobra y con lo que solo le tocaba.
  const loQueRecibira = sobreElTotal - sumaDe(cuentas, (c) => c.neto - Math.max(c.debido, c.entregado));
  const loQueLeTocaba = Math.max(0, sobreElTotal - sumaDe(cuentas, (c) => c.neto - c.debido));
  const sinEntregar = repartir(Math.max(0, loQueRecibira), (c) => c.debido - c.entregado);
  const absorbido = [...sinEntregar.values()].reduce((suma, monto) => suma + monto, 0);
  const delEntregado = repartir(Math.max(0, loQueLeTocaba - absorbido), (c) => Math.min(c.debido, c.entregado));
  return {
    exceso: new Map([...porId.keys()].map((id) => [id, sinEntregar.get(id)! + delEntregado.get(id)!])),
    compensado: Math.max(0, absorbido - loQueLeTocaba),
  };
}
