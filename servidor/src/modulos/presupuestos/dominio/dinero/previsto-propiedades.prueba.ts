/** Propiedades de lo previsto con muchos casos generados con semilla fija. */
import { describe, expect, it } from 'vitest';
import { q, renglonDe, rubroDeDinero } from '../../pruebas/dinero.js';
import { loQueFalta, type EntradaDelPrevisto, type HechoQueConsume, type RenglonPrevisto } from './previsto.js';
import type { Seguimiento } from './seguimiento.js';

const CASOS = 400;
const MESES = ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'];
const RUBROS = [
  rubroDeDinero('abono', { orden: 2 }),
  rubroDeDinero('luz', { orden: 1, conceptoIds: ['luz', 'abono'] }),
  rubroDeDinero('maiz', { mide: 'ingreso', orden: 3 }),
  rubroDeDinero('queso', { mide: 'ingreso', orden: 4 }),
];

type Azar = (limite: number) => number;

function azarDe(semilla: number): Azar {
  let estado = semilla;
  return (limite) => {
    estado = (estado * 48271) % 2147483647;
    return estado % limite;
  };
}

const elegir = <T>(azar: Azar, lista: readonly T[]): T => lista[azar(lista.length)]!;
const momento = (paso: number) => `2027-07-01T00:00:00.${String(paso * 10).padStart(6, '0')}Z`;

function hechoAl(azar: Azar, paso: number): HechoQueConsume {
  const ingreso = azar(2) === 0;
  return {
    id: `h${paso}`,
    registradoEn: momento(paso),
    mes: `${elegir(azar, MESES)}-01`,
    centavos: q(30 * (1 + azar(60))),
    medidas: ingreso ? ['ingreso'] : ['gasto'],
    conceptoId: ingreso ? undefined : elegir(azar, ['abono', 'luz']),
    adelantado: ingreso && azar(5) === 0,
  };
}

/** Una marca válida sobre algo que en ese momento falta; nula si no falta nada. */
function marcaAl(azar: Azar, paso: number, entrada: EntradaDelPrevisto): Seguimiento | null {
  const piezas = loQueFalta(entrada);
  if (piezas.length === 0) return null;
  const { renglonId, mes } = elegir(azar, piezas);
  const falta = piezas
    .filter((p) => p.renglonId === renglonId && p.mes === mes)
    .reduce((total, p) => total + p.pendiente, 0);
  const accion = elegir(azar, ['mover', 'quitar', 'ya_se_hizo'] as const);
  const centavos = azar(3) === 0 ? falta : 1 + azar(falta);
  const mesNuevo = accion === 'mover' ? `${elegir(azar, MESES)}-01` : null;
  return { id: `m${paso}`, registradoEn: momento(paso), renglonId, accion, centavos, mesOrigen: mes, mesNuevo };
}

function renglonesAl(azar: Azar): RenglonPrevisto[] {
  const todos = RUBROS.flatMap(({ id }) => MESES.map((mes) => renglonDe(id, mes, 50 * (1 + azar(30)))));
  return todos.filter(() => azar(3) === 0);
}

function casoDe(semilla: number) {
  const azar = azarDe(semilla);
  const entrada = {
    rubros: RUBROS,
    renglones: renglonesAl(azar),
    hechos: [] as HechoQueConsume[],
    seguimientos: [] as Seguimiento[],
    restoQueSeIgnora: elegir(azar, [0, q(100)]),
  };
  for (let paso = 1; paso <= 3 + azar(12); paso += 1) {
    const marca = azar(2) === 0 ? marcaAl(azar, paso, entrada) : null;
    if (marca) entrada.seguimientos.push(marca);
    else entrada.hechos.push(hechoAl(azar, paso));
  }
  return { azar, entrada };
}

const porRenglon = (entrada: EntradaDelPrevisto) => {
  const sumas = new Map<string, number>();
  for (const { renglonId, pendiente } of loQueFalta(entrada))
    sumas.set(renglonId, (sumas.get(renglonId) ?? 0) + pendiente);
  return sumas;
};

const total = (sumas: ReadonlyMap<string, number>) => [...sumas.values()].reduce((a, b) => a + b, 0);

const casos = Array.from({ length: CASOS }, (_, i) => casoDe(i * 7919 + 17));

describe(`lo previsto, en ${CASOS} casos generados`, () => {
  it('una marca solo cambia su renglón: mover conserva el total; quitar y «Ya se hizo» lo bajan en lo indicado', () => {
    let probadas = 0;
    for (const { azar, entrada } of casos) {
      const nueva = marcaAl(azar, 90, entrada);
      if (!nueva) continue;
      const antes = porRenglon(entrada);
      const despues = porRenglon({ ...entrada, seguimientos: [...entrada.seguimientos, nueva] });
      const esperado = nueva.accion === 'mover' ? 0 : nueva.centavos;
      expect(total(antes) - total(despues), JSON.stringify([entrada, nueva])).toBe(esperado);
      antes.delete(nueva.renglonId);
      despues.delete(nueva.renglonId);
      expect(despues).toEqual(antes);
      probadas += 1;
    }
    expect(probadas).toBeGreaterThan(CASOS / 2);
  });

  it('un hecho nunca aumenta lo que falta, ni el registrado ahora ni uno de antes', () => {
    for (const { azar, entrada } of casos) {
      const antes = porRenglon(entrada);
      const registrado = azar(2) === 0 ? momento(90) : `${momento(azar(12)).slice(0, -2)}5Z`;
      const hecho = { ...hechoAl(azar, 91), registradoEn: registrado };
      const despues = porRenglon({ ...entrada, hechos: [...entrada.hechos, hecho] });
      for (const [renglon, falta] of despues)
        expect(falta, JSON.stringify([entrada, hecho])).toBeLessThanOrEqual(antes.get(renglon) ?? 0);
    }
  });

  it('el resultado no depende del orden en que la base devuelve las filas', () => {
    for (const { azar, entrada } of casos) {
      const revolver = <T>(lista: readonly T[]) => [...lista].sort(() => azar(3) - 1);
      const revuelta = {
        rubros: revolver(entrada.rubros),
        renglones: revolver(entrada.renglones),
        hechos: revolver(entrada.hechos),
        seguimientos: revolver(entrada.seguimientos),
        restoQueSeIgnora: entrada.restoQueSeIgnora,
      };

      expect(loQueFalta(revuelta)).toEqual(loQueFalta(entrada));
    }
  });
});
