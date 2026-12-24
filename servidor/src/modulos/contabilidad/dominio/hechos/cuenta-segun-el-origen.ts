/**
 * De qué cuenta se corrige lo ya contabilizado (CT-ORI-m, H8, H3 y H11): de la que lo recibió, según el rol y la llave
 * que guarda cada línea del origen, y no de la enlazada hoy. Los saldos de balance siguen el enlace de hoy.
 */
import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import type { LineaDePartida } from '../linea-de-partida.js';
import type { FuncionDeLinea, LineaPlanificada } from './plan-de-hecho.js';

export type TipoDeCuentaDeLinea = 'balance' | 'resultados';

export interface OrigenDeLasLineas {
  /** Las líneas de las partidas vigentes del documento, de la más antigua a la más nueva. */
  lineas: readonly LineaDePartida[];
  tipoDe: (cuentaId: string) => TipoDeCuentaDeLinea | undefined;
  /** El saldo que ya gastaron las líneas anteriores de la misma partida, por cuenta. */
  usado: Map<string, number>;
  /** Sin el punto 5: quien busca en varios documentos mira primero la línea igual en todos (H11). */
  soloLaMismaFuncion?: boolean;
  /** De otro ejercicio, lo que sale usa la cuenta original aunque sea de balance (CT-ORI-n, caso d). */
  conLaCuentaOriginal?: boolean;
}

/** Una parte de la línea nueva; sin `cuentaId`, la busca el enlace de hoy. */
export interface ParteDeLinea {
  linea: LineaPlanificada;
  tipoDelOrigen: TipoDeCuentaDeLinea;
}

interface Saldo {
  cuentaId: string;
  funcion: FuncionDeLinea;
  centavos: number;
}

const PUENTES: readonly RolDeCuenta[] = ['puente_compras_de_inventario', 'puente_compras_de_activos'];

const montoDe = ({ debe, haber }: LineaPlanificada) => debe + haber;

/** El saldo por cuenta, visto desde el lado contrario al de la línea nueva: positivo es lo que ella puede quitar. */
function saldosDe(lineas: readonly LineaDePartida[], sentido: 1 | -1): Saldo[] {
  const saldos = new Map<string, Saldo>();
  for (const { cuentaId, debe, haber, rol, llave } of lineas) {
    const centavos = (saldos.get(cuentaId)?.centavos ?? 0) + (debe - haber) * sentido;
    saldos.set(cuentaId, { cuentaId, funcion: { rol: rol!, llave }, centavos });
  }
  return [...saldos.values()];
}

const sentidoDe = (linea: LineaPlanificada): 1 | -1 => (linea.haber > 0 ? 1 : -1);

/** Las líneas del mismo rol y llave; las de la alternativa solo si no hay ninguna propia. */
function deLaMismaFuncion(linea: LineaPlanificada, lineas: readonly LineaDePartida[]): LineaDePartida[] {
  const con = (rol: RolDeCuenta, llave: string | null) => lineas.filter((l) => l.rol === rol && l.llave === llave);
  const propias = con(linea.rol, linea.llave ?? null);
  const { alternativa } = linea;
  return propias.length > 0 || !alternativa ? propias : con(alternativa.rol, alternativa.llave ?? null);
}

const disponible = ({ cuentaId, centavos }: Saldo, usado: ReadonlyMap<string, number>) =>
  Math.max(0, centavos - (usado.get(cuentaId) ?? 0));

/** Cuánto de la línea a cada cuenta, sin pasar de su saldo; lo que no cabe va a la de la partida más antigua. */
function repartir(monto: number, saldos: readonly Saldo[], usado: Map<string, number>) {
  let resta = monto;
  const partes = saldos.map((saldo) => {
    const centavos = Math.min(disponible(saldo, usado), resta);
    resta -= centavos;
    return { ...saldo, centavos };
  });
  partes[0]!.centavos += resta;
  const conMonto = partes.filter(({ centavos }) => centavos > 0);
  for (const { cuentaId, centavos } of conMonto) usado.set(cuentaId, (usado.get(cuentaId) ?? 0) + centavos);
  return conMonto;
}

const conPuenteSinSaldar = (lineas: readonly LineaDePartida[]) =>
  PUENTES.some((puente) =>
    saldosDe(
      lineas.filter(({ rol }) => rol === puente),
      1,
    ).some(({ centavos }) => centavos !== 0),
  );

/** Sin línea igual: la única cuenta del mismo rol (otra llave) con saldo que cubre el monto. */
function unicaDelMismoRol(linea: LineaPlanificada, { lineas, usado }: OrigenDeLasLineas): Saldo | null {
  if (conPuenteSinSaldar(lineas)) return null;
  const roles: RolDeCuenta[] = [linea.rol];
  if (linea.rol === 'faltantes_de_inventario') roles.push('perdidas_no_deducibles');
  const delRol = lineas.filter(({ rol }) => rol && roles.includes(rol));
  const conSaldo = saldosDe(delRol, sentidoDe(linea)).filter(({ centavos }) => centavos > 0);
  const [unica] = conSaldo;
  return conSaldo.length === 1 && disponible(unica!, usado) >= montoDe(linea) ? unica! : null;
}

function cuentasDelOrigen(linea: LineaPlanificada, origen: OrigenDeLasLineas): Saldo[] | null {
  const propias = deLaMismaFuncion(linea, origen.lineas);
  if (propias.length > 0) return repartir(montoDe(linea), saldosDe(propias, sentidoDe(linea)), origen.usado);
  const unica = origen.soloLaMismaFuncion ? null : unicaDelMismoRol(linea, origen);
  if (!unica) return null;
  return repartir(montoDe(linea), [unica], origen.usado);
}

/**
 * La línea repartida en las cuentas que de verdad tienen ese gasto. Balance sigue el enlace de hoy solo si la cuenta del
 * origen y la de hoy (`hoy`) son las dos de balance.
 * @returns `null` si el origen no dice nada de esa línea: queda el enlace de hoy.
 */
export function segunLasCuentasDelOrigen(
  linea: LineaPlanificada,
  hoy: string | null,
  origen: OrigenDeLasLineas,
): ParteDeLinea[] | null {
  const saldos = cuentasDelOrigen(linea, origen);
  if (!saldos) return null;
  return saldos.map(({ cuentaId, funcion, centavos }) => {
    const tipo = origen.tipoDe(cuentaId) ?? 'resultados';
    const sigueElEnlace =
      !origen.conLaCuentaOriginal && tipo === 'balance' && hoy !== null && origen.tipoDe(hoy) === 'balance';
    const monto = linea.haber > 0 ? { debe: 0, haber: centavos } : { debe: centavos, haber: 0 };
    const parte = sigueElEnlace ? { ...linea, ...monto } : { ...linea, ...monto, cuentaId, funcion };
    return { linea: parte, tipoDelOrigen: tipo };
  });
}
