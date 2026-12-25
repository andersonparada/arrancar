/**
 * Secuencias al azar, con semilla fija, de liberaciones sobre una línea limpia (`docs/modulos/diseno-planilla.md`
 * §43.16, paso 6a): para todo grupo de órdenes, lo liberado sin nombrar a ninguna de él no pasa de la línea menos lo que
 * el grupo frena solo. Lo que frena se calcula aquí directo, sin la medición.
 */
import { describe, expect, it } from 'vitest';
import { descuento } from '../calculo/embargos.soporte.js';
import { loLiberable } from './lo-liberable.js';
import type { LiberacionDeLaLinea, LineaRetenida } from './retencion.js';
import {
  comun,
  lineaRetenida,
  oficio,
  ordenDeRetencion,
  paraMedir,
  persona,
  posteriores,
} from './retenciones.soporte.js';

/** El 35 % del devengado: todo lo que va delante le quita al común otro tanto. */
const MONTO = 350_000;
const PASO = 50_000;
const IDS = ['a', 'b', 'c'];

/** Generador congruencial (mulberry32): la misma semilla da las mismas secuencias. */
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
/** Lo que cada orden frena sola: por su cuota si va delante, o por sus atrasos si son alimentos posteriores. */
type Cifras = Record<string, number>;
type Clase = 'cuota' | 'atrasos';

const grupos = IDS.reduce<string[][]>((todos, id) => [...todos, ...todos.map((grupo) => [...grupo, id])], [[]]);

function personaDe(clase: Clase, cifras: Cifras, linea: LineaRetenida) {
  const ids = Object.keys(cifras);
  if (clase === 'cuota') {
    const delante = ids.map((id) =>
      paraMedir(descuento({ id, cuota: cifras[id]!, fechaDeNotificacion: '2026-01-05' })),
    );
    return persona({ lineas: [linea], ordenesDeHoy: [comun(MONTO), ...delante] });
  }
  const base = persona({ lineas: [linea], ordenesDeHoy: [comun(MONTO), ...ids.map((id) => posteriores({ id }))] });
  const oficios = ids.map((id) => {
    const suyo = oficio({ traeAtrasos: 'si', montoDeAtrasos: cifras[id]! });
    return [id, ordenDeRetencion({ descuentoId: id, oficios: [suyo] })] as const;
  });
  return { ...base, ordenes: new Map([...base.ordenes, ...oficios]) };
}

interface Secuencia {
  clase: Clase;
  cifras: Cifras;
  trasElCese: boolean;
  pasos: Array<LiberacionDeLaLinea & { pagada: boolean }>;
}

const lineaDe = ({ trasElCese, pasos }: Secuencia): LineaRetenida => {
  const suma = (pagada: boolean) =>
    pasos.filter((paso) => paso.pagada === pagada).reduce((total, { monto }) => total + monto, 0);
  return lineaRetenida('noviembre', {
    monto: MONTO,
    trasElCese,
    piso: trasElCese ? MONTO : 0,
    pagadoLiberado: suma(true),
    liberable: suma(false),
    liberaciones: pasos,
  });
};

/** Libera casi siempre todo lo que se puede, que es lo que más aprieta la regla. */
function darUnPaso(azar: Azar, secuencia: Secuencia): void {
  const nombradas = grupos[azar(grupos.length)]!.filter((id) => id in secuencia.cifras);
  const linea = lineaDe(secuencia);
  const pedido = { lineaId: 'noviembre', nombradas: ['comun', ...nombradas], siempre: false };
  const { maximo } = loLiberable(personaDe(secuencia.clase, secuencia.cifras, linea), pedido)!;
  const monto = azar(2) === 0 ? maximo : Math.min(maximo, PASO * (1 + azar(4)));
  if (monto > 0) secuencia.pasos.push({ monto, nombradas: pedido.nombradas, pagada: azar(2) === 0 });
}

function secuenciaAlAzar(azar: Azar, clase: Clase): Secuencia {
  const ids = IDS.slice(0, 2 + azar(2));
  const cifras = Object.fromEntries(ids.map((id) => [id, PASO * (1 + azar(5))]));
  return { clase, cifras, trasElCese: clase === 'cuota' && azar(2) === 0, pasos: [] };
}

/** Los grupos de órdenes sin consentimiento suficiente: lo liberado sin ellas invade lo que frenan. */
function invadidos({ cifras, pasos }: Secuencia): string[][] {
  return grupos.filter((grupo) => {
    const frena = Math.min(
      MONTO,
      grupo.reduce((suma, id) => suma + (cifras[id] ?? 0), 0),
    );
    const sinEllas = pasos
      .filter(({ nombradas }) => !nombradas.some((id) => grupo.includes(id)))
      .reduce((suma, { monto }) => suma + monto, 0);
    return grupo.length > 0 && sinEllas > MONTO - frena;
  });
}

describe('lo liberable en secuencias de liberaciones', () => {
  it.each<Clase>(['cuota', 'atrasos'])('ningún grupo de órdenes pierde lo que frena (por %s)', (clase) => {
    const azar = azarDe(20_261_224);
    let liberaciones = 0;
    for (let numero = 0; numero < 300; numero++) {
      const secuencia = secuenciaAlAzar(azar, clase);
      for (let paso = 0; paso < 6; paso++) {
        darUnPaso(azar, secuencia);
        expect(invadidos(secuencia), JSON.stringify(secuencia)).toEqual([]);
      }
      liberaciones += secuencia.pasos.length;
    }
    expect(liberaciones).toBeGreaterThan(300);
  });
});
