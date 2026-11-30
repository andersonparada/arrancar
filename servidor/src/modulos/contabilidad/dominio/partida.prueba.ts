import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AprobarLaPropia, EstadoDePartidaInvalido, PartidaDescuadrada, PartidaInvalida } from './errores-de-partida.js';
import { lineasDeDatos, totalesDe } from './linea-de-partida.js';
import { Partida } from './partida.js';
import type { DatosDePartida } from './reglas-de-partida.js';

const empresa = Identificador.nuevo<'Empresa'>();
const contexto = { hoy: '2026-09-29', inicio: '2026-01-01' };
const cuentaA = crypto.randomUUID();
const cuentaB = crypto.randomUUID();

function datos(cambios: Partial<DatosDePartida> = {}): DatosDePartida {
  return {
    tipo: 'diario',
    fecha: '2026-09-15',
    periodo13: false,
    glosa: 'Alquiler',
    referenciaDeRespaldo: null,
    esConciliatoria: false,
    lineas: lineasDeDatos([
      { cuentaId: cuentaA, debe: 10_000, haber: 0 },
      { cuentaId: cuentaB, debe: 0, haber: 10_000 },
    ]),
    ...cambios,
  };
}

describe('las líneas', () => {
  it('se numeran y cada una lleva uno de los dos montos', () => {
    const lineas = lineasDeDatos([
      { cuentaId: cuentaA, debe: 5, haber: 0 },
      { cuentaId: cuentaB, debe: 0, haber: 5 },
    ]);

    expect(lineas.map(({ numero }) => numero)).toEqual([1, 2]);
    expect(totalesDe(lineas)).toEqual({ debe: 5, haber: 5 });
    expect(() => lineasDeDatos([{ cuentaId: cuentaA, debe: 0, haber: 0 }])).toThrow(PartidaInvalida);
    expect(() => lineasDeDatos([{ cuentaId: cuentaA, debe: 1, haber: 1 }])).toThrow(PartidaInvalida);
    expect(() => lineasDeDatos([{ cuentaId: cuentaA, debe: -1, haber: 0 }])).toThrow(PartidaInvalida);
    expect(() => lineasDeDatos([{ cuentaId: cuentaA, debe: 1.5, haber: 0 }])).toThrow(PartidaInvalida);
    expect(() => lineasDeDatos([])).toThrow(PartidaInvalida);
  });
});

describe('el ciclo de una partida manual', () => {
  it('nace en borrador con el total en centavos y se contabiliza con su número', () => {
    const partida = Partida.crearManual(empresa, datos(), contexto);
    expect(partida.instantanea()).toMatchObject({ estado: 'borrador', numero: null, total: 10_000, mes: 9 });

    partida.contabilizar({ numero: 7, anio: 2026 });

    expect(partida.instantanea()).toMatchObject({ estado: 'contabilizada', numero: 7, anioDeNumero: 2026 });
    expect(() => partida.editarBorrador(datos(), contexto)).toThrow(EstadoDePartidaInvalido);
    expect(() => partida.contabilizar({ numero: 8, anio: 2026 })).toThrow(EstadoDePartidaInvalido);
  });

  it('no se contabiliza ni se envía si no cuadra', () => {
    const lineas = lineasDeDatos([
      { cuentaId: cuentaA, debe: 10_000, haber: 0 },
      { cuentaId: cuentaB, debe: 0, haber: 9_999 },
    ]);
    const partida = Partida.crearManual(empresa, datos({ lineas }), contexto);

    expect(() => partida.contabilizar({ numero: 1, anio: 2026 })).toThrow(PartidaDescuadrada);
    expect(() => partida.enviarAAprobar(crypto.randomUUID())).toThrow(PartidaDescuadrada);
  });

  it('quien la envía no la aprueba, salvo que pueda aprobar las propias', () => {
    const autor = crypto.randomUUID();
    const partida = Partida.crearManual(empresa, datos(), contexto);
    partida.enviarAAprobar(autor);

    expect(() => partida.aprobar({ usuarioId: autor, puedeAprobarPropias: false }, new Date())).toThrow(
      AprobarLaPropia,
    );
    expect(partida.aprobar({ usuarioId: crypto.randomUUID(), puedeAprobarPropias: false }, new Date())).toBe(false);
    expect(partida.aprobar({ usuarioId: autor, puedeAprobarPropias: true }, new Date())).toBe(true);
  });

  it('anular guarda quién, cuándo y por qué, y solo vale para lo contabilizado', () => {
    const partida = Partida.crearManual(empresa, datos(), contexto);
    const usuarioId = crypto.randomUUID();
    expect(() => partida.anular({ usuarioId, motivo: 'x', ahora: new Date() })).toThrow(EstadoDePartidaInvalido);

    partida.contabilizar({ numero: 1, anio: 2026 });
    expect(() => partida.anular({ usuarioId, motivo: ' ', ahora: new Date() })).toThrow(PartidaInvalida);
    partida.anular({ usuarioId, motivo: ' Duplicada ', ahora: new Date() });

    expect(partida.instantanea()).toMatchObject({
      estado: 'anulada',
      numero: 1,
      anuladaPor: usuarioId,
      motivoDeAnulacion: 'Duplicada',
    });
  });
});

describe('la reversa', () => {
  it('invierte las líneas, apunta a su original y lleva la glosa con el número', () => {
    const original = Partida.crearManual(empresa, datos({ esConciliatoria: true }), contexto);
    original.contabilizar({ numero: 12, anio: 2026 });

    const reversa = Partida.reversaDe(original, { fecha: '2026-09-29', motivo: ' Error ' });

    expect(reversa.instantanea()).toMatchObject({
      estado: 'borrador',
      tipo: 'correccion',
      glosa: 'Reversa de la partida 12: Error',
      reversaDeId: original.id,
      total: 10_000,
      esConciliatoria: true,
    });
    expect(reversa.lineas.map(({ debe, haber }) => [debe, haber])).toEqual([
      [0, 10_000],
      [10_000, 0],
    ]);
  });

  it('solo se reversa lo contabilizado y con motivo', () => {
    const borrador = Partida.crearManual(empresa, datos(), contexto);
    expect(() => Partida.reversaDe(borrador, { fecha: '2026-09-29', motivo: 'x' })).toThrow(EstadoDePartidaInvalido);
    borrador.contabilizar({ numero: 1, anio: 2026 });
    expect(() => Partida.reversaDe(borrador, { fecha: '2026-09-29', motivo: '' })).toThrow(PartidaInvalida);
  });
});
