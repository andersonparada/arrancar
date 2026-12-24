import { conciliatoriasDeLaCuenta, type Conciliatoria, type ConciliatoriaDeCuenta } from './conciliatorias.js';

/** Una línea de saldo que un módulo informó, con la cuenta contable a la que su rol y llave están enlazados. */
export interface SaldoDeAuxiliarEnlazado {
  modulo: string;
  rol: string;
  llave: string | null;
  /** Positivo = deudor, negativo = acreedor. */
  montoCentavos: number;
  /** La cuenta enlazada; `null` si el rol (y su llave) aún no tienen cuenta. */
  cuentaId: string | null;
}

/** Lo que dicen los auxiliares y lo que dice el mayor de una cuenta, y cuánto sobra o falta en el mayor. */
export interface DiferenciaDeCuadratura {
  cuentaId: string;
  auxiliaresCentavos: number;
  mayorCentavos: number;
  /** Mayor − auxiliares: positivo si el mayor tiene de más (deudor), negativo si de menos. */
  diferenciaCentavos: number;
  /** Lo que el Mayor asienta en otra fecha (partidas conciliatorias), Debe − Haber. */
  conciliatoriasCentavos: number;
  /** Mayor + conciliatorias − auxiliares: lo único que es una diferencia de verdad. */
  sinExplicarCentavos: number;
  documentos: ConciliatoriaDeCuenta[];
  /** Los módulos que informaron saldos de esta cuenta. */
  modulos: string[];
  roles: string[];
}

/** Un rol (con su llave) que un módulo informó y que todavía no tiene cuenta contable. */
export interface SaldoSinEnlace {
  modulo: string;
  rol: string;
  llave: string | null;
  montoCentavos: number;
}

export interface ResultadoDeCuadratura {
  /** Todas las cuentas que algún módulo informó, cuadren o no. */
  comparadas: DiferenciaDeCuadratura[];
  diferencias: DiferenciaDeCuadratura[];
  sinEnlace: SaldoSinEnlace[];
}

interface Acumulado {
  centavos: number;
  modulos: Set<string>;
  roles: Set<string>;
}

function acumular(saldos: readonly SaldoDeAuxiliarEnlazado[]): Map<string, Acumulado> {
  const porCuenta = new Map<string, Acumulado>();
  for (const saldo of saldos) {
    if (saldo.cuentaId === null) continue;
    const actual = porCuenta.get(saldo.cuentaId) ?? { centavos: 0, modulos: new Set(), roles: new Set() };
    actual.centavos += saldo.montoCentavos;
    actual.modulos.add(saldo.modulo);
    actual.roles.add(saldo.rol);
    porCuenta.set(saldo.cuentaId, actual);
  }
  return porCuenta;
}

function sinEnlaceDe(saldos: readonly SaldoDeAuxiliarEnlazado[]): SaldoSinEnlace[] {
  const agrupados = new Map<string, SaldoSinEnlace>();
  for (const { cuentaId, ...saldo } of saldos) {
    if (cuentaId !== null || saldo.montoCentavos === 0) continue;
    const clave = `${saldo.modulo}|${saldo.rol}|${saldo.llave ?? ''}`;
    const previo = agrupados.get(clave);
    agrupados.set(clave, { ...saldo, montoCentavos: (previo?.montoCentavos ?? 0) + saldo.montoCentavos });
  }
  return [...agrupados.values()];
}

function comparar(
  { cuentaId, acumulado, mayorCentavos }: { cuentaId: string; acumulado: Acumulado; mayorCentavos: number },
  conciliatorias: readonly Conciliatoria[],
): DiferenciaDeCuadratura {
  const documentos = conciliatoriasDeLaCuenta(conciliatorias, cuentaId);
  const conciliatoriasCentavos = documentos.reduce((suma, { centavos }) => suma + centavos, 0);
  const diferenciaCentavos = mayorCentavos - acumulado.centavos;
  return {
    cuentaId,
    auxiliaresCentavos: acumulado.centavos,
    mayorCentavos,
    diferenciaCentavos,
    conciliatoriasCentavos,
    sinExplicarCentavos: diferenciaCentavos + conciliatoriasCentavos,
    documentos,
    modulos: [...acumulado.modulos],
    roles: [...acumulado.roles],
  };
}

/**
 * Compara, cuenta por cuenta, lo que suman los saldos de los auxiliares de los módulos con lo que dice el mayor
 * (Debe − Haber a la fecha), sumando lo que las conciliatorias explican. Varios roles o llaves enlazados a la misma
 * cuenta se suman antes de comparar. Una cuenta que ningún módulo informa no se compara.
 */
export function cuadrarConElMayor(
  saldos: readonly SaldoDeAuxiliarEnlazado[],
  mayor: ReadonlyMap<string, number>,
  conciliatorias: readonly Conciliatoria[] = [],
): ResultadoDeCuadratura {
  const comparadas = [...acumular(saldos)].map(([cuentaId, acumulado]) =>
    comparar({ cuentaId, acumulado, mayorCentavos: mayor.get(cuentaId) ?? 0 }, conciliatorias),
  );
  const diferencias = comparadas.filter(({ sinExplicarCentavos }) => sinExplicarCentavos !== 0);
  return { comparadas, diferencias, sinEnlace: sinEnlaceDe(saldos) };
}
