/**
 * Escenarios al azar, con semilla fija: lo liberable contra un cálculo directo de la regla que no usa la medición
 * (`docs/modulos/diseno-planilla.md` §43.16, paso 6a). Varios meses de Q300 de un embargo común y hasta dos órdenes de
 * alimentos posteriores, cada una frenando por su cuota, por atrasos sin cifra o por atrasos con cifra.
 */
import { describe, expect, it } from 'vitest';
import { liberadoPorPagar } from './liberado-por-pagar.js';
import { loLiberable } from './lo-liberable.js';
import { medirRetenciones } from './disputa-de-la-retencion.js';
import { estadoDeLaLinea } from './partes-de-la-retencion.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';
import {
  comun,
  lineaRetenida,
  oficio,
  ordenDeRetencion,
  persona,
  posteriores,
  type Mes,
} from './retenciones.soporte.js';

const MONTO = 30_000;
const PASO = 5_000;
const MESES_EN_ORDEN: Mes[] = ['octubre', 'noviembre', 'diciembre'];
const AJENAS = ['a', 'b'] as const;
const PETICIONES = [[], ['a'], ['b'], ['a', 'b']];

type Freno = { por: 'cuota' } | { por: 'atrasos'; monto: number | null };
interface Escenario {
  lineas: LineaRetenida[];
  frenos: Record<string, Freno>;
}

/** Generador congruencial (mulberry32): la misma semilla da los mismos escenarios. */
function azarDe(semilla: number): (opciones: number) => number {
  let estado = semilla;
  return (opciones) => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4_294_967_296) * opciones);
  };
}

type Azar = ReturnType<typeof azarDe>;

const hasta = (azar: Azar, tope: number): number => azar(tope / PASO + 1) * PASO;

function lineaAlAzar(azar: Azar, mes: Mes): LineaRetenida {
  const pagadoLibre = azar(3) === 0 ? hasta(azar, MONTO) : 0;
  const pagadoLiberado = azar(2) === 0 ? hasta(azar, MONTO - pagadoLibre) : 0;
  const liberable = azar(3) === 0 ? hasta(azar, MONTO - pagadoLibre - pagadoLiberado) : 0;
  const primera = hasta(azar, pagadoLiberado + liberable);
  const liberaciones = [primera, pagadoLiberado + liberable - primera]
    .filter((monto) => monto > 0)
    .map((monto) => ({ monto, nombradas: ['comun', ...PETICIONES[azar(PETICIONES.length)]!] }));
  return lineaRetenida(mes, { pagadoLibre, pagadoLiberado, liberable, liberaciones });
}

function frenoAlAzar(azar: Azar): Freno {
  const clase = azar(4);
  if (clase === 0) return { por: 'cuota' };
  return { por: 'atrasos', monto: clase === 1 ? null : PASO * (1 + azar(14)) };
}

function escenarioAlAzar(azar: Azar): Escenario {
  const lineas = MESES_EN_ORDEN.slice(0, 1 + azar(3)).map((mes) => lineaAlAzar(azar, mes));
  const ajenas = AJENAS.slice(0, 1 + azar(2));
  return { lineas, frenos: Object.fromEntries(ajenas.map((id) => [id, frenoAlAzar(azar)])) };
}

const oficioDe = (freno: Freno) =>
  freno.por === 'cuota'
    ? oficio({ rigeDesde: '2026-01-01' })
    : oficio({ traeAtrasos: 'si', montoDeAtrasos: freno.monto });

function personaDe({ lineas, frenos }: Escenario): RetencionesDeUnaPersona {
  const ids = Object.keys(frenos);
  const base = persona({ lineas, ordenesDeHoy: [comun(), ...ids.map((id) => posteriores({ id }))] });
  const ordenes = ids.map((id) => ordenDeRetencion({ descuentoId: id, oficios: [oficioDe(frenos[id]!)] }));
  return {
    ...base,
    ordenes: new Map([...base.ordenes, ...ordenes.map((orden) => [orden.descuentoId, orden] as const)]),
  };
}

const porPagar = (linea: LineaRetenida): number => MONTO - linea.pagadoLibre - linea.pagadoLiberado;

/** La cifra de atrasos repartida desde el mes más reciente sobre lo que cada línea tiene sin entregar. */
function parteDeLaCifra(lineas: LineaRetenida[], lineaId: string, cifra: number): number {
  let queda = cifra;
  for (const linea of [...lineas].reverse()) {
    const toma = Math.min(queda, porPagar(linea));
    if (linea.lineaId === lineaId) return toma;
    queda -= toma;
  }
  return 0;
}

const esTotal = (freno: Freno): boolean => freno.por === 'cuota' || freno.monto === null;

const sumaDeCifras = (frenos: Freno[]): number =>
  frenos.reduce((suma, freno) => suma + (freno.por === 'atrasos' ? (freno.monto ?? 0) : 0), 0);

/** Lo que las órdenes dadas reclaman de una línea, contando como sin entregar lo que de ella salió liberado. */
function reclaman({ lineas, frenos }: Escenario, linea: LineaRetenida, ids: string[]): number {
  const suyos = ids.map((id) => frenos[id]!);
  if (suyos.some(esTotal)) return MONTO - linea.pagadoLibre;
  const enBruto = lineas.map((otra) => (otra === linea ? { ...otra, pagadoLiberado: 0 } : otra));
  return parteDeLaCifra(enBruto, linea.lineaId, sumaDeCifras(suyos));
}

function disputaDirecta({ lineas, frenos }: Escenario, linea: LineaRetenida): number {
  const todos = Object.values(frenos);
  if (porPagar(linea) <= 0) return linea.pagadoLiberado;
  if (todos.some((freno) => freno.por === 'cuota')) return MONTO;
  if (todos.some(esTotal)) return MONTO - linea.pagadoLibre;
  return linea.pagadoLiberado + parteDeLaCifra(lineas, linea.lineaId, sumaDeCifras(todos));
}

/** Lo que los atrasos toman de lo que la línea tiene sin entregar; lo que ya salió liberado no les abona. */
function atrasosSinEntregar({ lineas, frenos }: Escenario, linea: LineaRetenida, ids: string[]): number {
  const suyos = ids.map((id) => frenos[id]!);
  if (porPagar(linea) <= 0 || suyos.some((freno) => freno.por === 'cuota')) return 0;
  return suyos.some(esTotal) ? porPagar(linea) : parteDeLaCifra(lineas, linea.lineaId, sumaDeCifras(suyos));
}

/** Todos los grupos de órdenes, sin el vacío. */
const gruposDe = (ids: string[]): string[][] =>
  ids.reduce<string[][]>((grupos, id) => [...grupos, ...grupos.map((grupo) => [...grupo, id])], [[]]).slice(1);

/** La regla: la disputa menos lo que reclaman las no nombradas sin su consentimiento y menos lo que ya salió. */
function maximoDirecto(escenario: Escenario, linea: LineaRetenida, nombradas: string[]): number {
  const sinNombrar = Object.keys(escenario.frenos).filter((id) => !nombradas.includes(id));
  const reclamado = reclaman(escenario, linea, sinNombrar);
  const levanta = (otras: string[]) =>
    reclamado -
    reclaman(
      escenario,
      linea,
      sinNombrar.filter((id) => !otras.includes(id)),
    );
  const consentido = Math.min(
    linea.liberaciones.reduce((suma, { monto, nombradas: otras }) => suma + Math.min(monto, levanta([...otras])), 0),
    levanta(linea.liberaciones.flatMap(({ nombradas: otras }) => [...otras])),
  );
  const porGrupo = gruposDe(sinNombrar).map((grupo) => {
    const salio = linea.liberaciones.filter(({ nombradas: otras }) => otras.some((id) => grupo.includes(id)));
    return reclaman(escenario, linea, grupo) - salio.reduce((suma, { monto }) => suma + monto, 0);
  });
  const reservado = Math.max(reclamado - consentido, ...porGrupo, atrasosSinEntregar(escenario, linea, sinNombrar));
  const queda = porPagar(linea) - reservado;
  const suelta = Math.min(disputaDirecta(escenario, linea) - reservado - linea.pagadoLiberado, queda);
  return Math.max(0, suelta - linea.liberable);
}

const liberableDe = (escenario: Escenario, lineaId: string, nombradas: string[]) =>
  loLiberable(personaDe(escenario), { lineaId, nombradas: ['comun', ...nombradas], siempre: false })!;

/** Lo que de una línea todavía puede salir: sin resolución, ya autorizado y por pedir. */
function puedeSalir(escenario: Escenario, linea: LineaRetenida, nombradas: string[]): number {
  const medida = medirRetenciones(personaDe(escenario), { siempre: false }).get(linea.lineaId)!;
  const reglas = { conExcepcion: false };
  const { sinDisputa } = estadoDeLaLinea(linea, { medida, orden: undefined, reglas, liberado: [] });
  return sinDisputa.monto + linea.liberable + liberableDe(escenario, linea.lineaId, nombradas).maximo;
}

function pagarLoAutorizado(escenario: Escenario, lineaId: string): Escenario {
  const lineas = escenario.lineas.map((linea) =>
    linea.lineaId === lineaId
      ? { ...linea, pagadoLiberado: linea.pagadoLiberado + linea.liberable, liberable: 0 }
      : linea,
  );
  return { ...escenario, lineas };
}

/** De lo autorizado, a veces ya salió una parte: así lo que queda se puede pagar en parte. */
function conPagoDeUnaParte(linea: LineaRetenida, azar: Azar): LineaRetenida {
  const salido = azar(2) === 0 ? hasta(azar, linea.liberable - PASO) : 0;
  const liberaciones = linea.liberaciones.map(({ porPagar: resto, ...liberacion }) => ({
    ...liberacion,
    porPagar: { ...resto!, monto: resto!.monto - salido },
  }));
  return { ...linea, pagadoLiberado: salido, liberable: linea.liberable - salido, liberaciones };
}

/** Sin nada pagado antes: cada línea, en un orden al azar, autoriza lo más que hoy se puede pedir. */
function autorizarTodo({ lineas, frenos }: Escenario, azar: Azar): Escenario {
  const limpias = lineas.map((linea) => ({ ...linea, pagadoLiberado: 0, liberable: 0, liberaciones: [] }));
  let escenario: Escenario = { lineas: limpias, frenos };
  const enOrden = limpias.map(({ lineaId }) => ({ lineaId, turno: azar(100) })).sort((a, b) => a.turno - b.turno);
  for (const { lineaId } of enOrden) {
    const nombradas = ['comun', ...PETICIONES[azar(PETICIONES.length)]!];
    const monto = liberableDe(escenario, lineaId, nombradas).maximo;
    if (monto === 0) continue;
    const porPagarDeElla = { autorizacionId: lineaId, monto, propia: false };
    const conElla = escenario.lineas.map((linea) =>
      linea.lineaId === lineaId
        ? { ...linea, liberable: monto, liberaciones: [{ monto, nombradas, porPagar: porPagarDeElla }] }
        : linea,
    );
    escenario = { lineas: conElla, frenos };
  }
  const pagadas = escenario.lineas.map((linea) => (linea.liberable > 0 ? conPagoDeUnaParte(linea, azar) : linea));
  return { lineas: pagadas, frenos };
}

/** De cada línea, lo que hoy se puede pagar y lo que frenan las órdenes que ninguna de sus liberaciones nombra. */
function loQueSaleHoy(escenario: Escenario) {
  const hoy = personaDe(escenario);
  const liberado = liberadoPorPagar(hoy, { siempre: false });
  const medidas = medirRetenciones(hoy, { siempre: false });
  return escenario.lineas.map((linea) => {
    const { porPagar: suyas, seLiberaHoy } = liberado.get(linea.lineaId) ?? { porPagar: [], seLiberaHoy: null };
    const datos = { medida: medidas.get(linea.lineaId)!, orden: undefined, reglas: { conExcepcion: false } };
    const estado = estadoDeLaLinea(linea, { ...datos, liberado: suyas, seLiberaHoy });
    const nombradas = linea.liberaciones.flatMap((liberacion) => liberacion.nombradas);
    const sinNombrar = Object.keys(escenario.frenos).filter((id) => !nombradas.includes(id));
    const porCuota = sinNombrar.some((id) => escenario.frenos[id]!.por === 'cuota');
    const frenado = porCuota ? porPagar(linea) : atrasosSinEntregar(escenario, linea, sinNombrar);
    return { linea, sale: estado.sinDisputa.monto + estado.liberada.monto, frenado };
  });
}

const escenarios = (semilla: number, cuantos: number): Escenario[] => {
  const azar = azarDe(semilla);
  return Array.from({ length: cuantos }, () => escenarioAlAzar(azar));
};

/** Cada escenario con cada una de sus líneas y cada combinación de órdenes nombradas. */
const casos = (lista: Escenario[]) =>
  lista.flatMap((escenario) =>
    escenario.lineas.flatMap((linea) => PETICIONES.map((nombradas) => ({ escenario, linea, nombradas }))),
  );

describe('lo liberable en escenarios al azar', () => {
  const todos = casos(escenarios(20_261_224, 250));

  it('coincide con el cálculo directo de la regla y nunca pasa de lo pendiente', () => {
    for (const { escenario, linea, nombradas } of todos) {
      const { maximo } = liberableDe(escenario, linea.lineaId, nombradas);
      const contexto = JSON.stringify({ escenario, linea: linea.lineaId, nombradas });

      expect(maximo, contexto).toBe(maximoDirecto(escenario, linea, nombradas));
      expect(maximo + linea.liberable, contexto).toBeLessThanOrEqual(Math.max(porPagar(linea), linea.liberable));
    }
    expect(
      todos.filter((c) => liberableDe(c.escenario, c.linea.lineaId, c.nombradas).maximo > 0).length,
    ).toBeGreaterThan(100);
  });

  it('una orden que no se nombra sigue frenando todo lo suyo', () => {
    for (const { escenario, linea } of todos) {
      expect(liberableDe(escenario, linea.lineaId, []).maximo, JSON.stringify({ escenario })).toBe(0);
    }
  });

  it('pagar una liberación no aumenta lo que puede salir de ninguna línea', () => {
    for (const { escenario, linea, nombradas } of todos) {
      for (const pagada of escenario.lineas.filter(({ liberable }) => liberable > 0)) {
        const despues = pagarLoAutorizado(escenario, pagada.lineaId);
        const misma = despues.lineas.find(({ lineaId }) => lineaId === linea.lineaId)!;
        const antes = puedeSalir(escenario, linea, nombradas) - (linea === pagada ? pagada.liberable : 0);
        const contexto = JSON.stringify({ escenario, linea: linea.lineaId, pagada: pagada.lineaId, nombradas });

        expect(puedeSalir(despues, misma, nombradas), contexto).toBeLessThanOrEqual(antes);
      }
    }
  });

  it('pagando juntas las autorizadas, de ninguna línea sale lo que frena una orden que nadie nombra', () => {
    const azar = azarDe(431);
    let pagadas = 0;
    for (const escenario of escenarios(99, 250)) {
      const autorizado = autorizarTodo(escenario, azar);
      for (const { linea, sale, frenado } of loQueSaleHoy(autorizado)) {
        const contexto = JSON.stringify({ autorizado, linea: linea.lineaId });
        expect(sale, contexto).toBeLessThanOrEqual(Math.max(0, porPagar(linea) - frenado));
        if (sale > 0 && linea.liberable > 0) pagadas += 1;
      }
    }
    expect(pagadas).toBeGreaterThan(50);
  });
});
