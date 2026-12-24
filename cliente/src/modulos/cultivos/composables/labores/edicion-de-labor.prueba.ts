import { describe, expect, it } from 'vitest';
import {
  datosDeLabor,
  errorDeJornales,
  faltaParaGuardar,
  jornalesConIgssDeLaLabor,
  jornalesDeLaLabor,
  laborNueva,
  mediosDeTexto,
  nombresSinIgss,
  otraIgual,
  seAnotanEnElDia,
  sinJornales,
  sumarMedio,
  textoDeMedios,
  trabajadorNuevo,
  type EdicionDeLabor,
} from './edicion-de-labor';

const completa = (cambios: Partial<EdicionDeLabor> = {}): EdicionDeLabor => ({
  ...laborNueva('2026-12-09', 'ciclo-1'),
  tipoDeLaborId: 'tipo-1',
  ...cambios,
});

describe('jornales de medio en medio', () => {
  it('cuenta los medios de un texto y trata lo inválido como cero', () => {
    expect(mediosDeTexto('2.5')).toBe(5);
    expect(mediosDeTexto('')).toBe(0);
    expect(mediosDeTexto('abc')).toBe(0);
    expect(mediosDeTexto('-3')).toBe(0);
  });

  it('muestra los medios sin decimales de más', () => {
    expect(textoDeMedios(5)).toBe('2.5');
    expect(textoDeMedios(4)).toBe('2');
  });

  it('sube y baja medio jornal sin bajar de cero', () => {
    expect(sumarMedio('1', 1)).toBe('1.5');
    expect(sumarMedio('1.5', 1)).toBe('2');
    expect(sumarMedio('0', -1)).toBe('0');
    expect(sumarMedio('', 1)).toBe('0.5');
  });
});

describe('totales de la labor', () => {
  it('sin detalle usa lo escrito y limita los del IGSS a los jornales', () => {
    const edicion = completa({ jornales: '3', jornalesConIgss: '5' });
    expect(jornalesDeLaLabor(edicion)).toBe(6);
    expect(jornalesConIgssDeLaLabor(edicion, new Set())).toBe(6);
  });

  it('con detalle suma a los trabajadores y cuenta como IGSS a los afiliados del catálogo', () => {
    const edicion = completa({
      conDetalle: true,
      trabajadores: [
        { clave: 1, jornaleroId: 'a', jornales: '1' },
        { clave: 2, jornaleroId: 'b', jornales: '0.5' },
      ],
    });
    expect(jornalesDeLaLabor(edicion)).toBe(3);
    expect(jornalesConIgssDeLaLabor(edicion, new Set(['a']))).toBe(2);
  });
});

describe('lo que se manda', () => {
  it('manda los jornales con dos decimales y lo opcional vacío como nulo', () => {
    const datos = datosDeLabor(completa({ jornales: '2.5', jornalesConIgss: '1', observaciones: '  ' }));
    expect(datos).toMatchObject({
      cicloId: 'ciclo-1',
      tipoDeLaborId: 'tipo-1',
      jornales: '2.50',
      jornalesConIgss: '1.00',
      tarifa: null,
      trabajadores: [],
      activoFijoId: null,
      horasDeMaquina: null,
      areaTrabajadaM2: null,
      observaciones: null,
    });
  });

  it('con detalle manda a los trabajadores y deja que el servidor cuente el IGSS', () => {
    const datos = datosDeLabor(
      completa({
        conDetalle: true,
        trabajadores: [
          { clave: 1, jornaleroId: 'a', jornales: '1' },
          { clave: 2, jornaleroId: null, jornales: '1' },
        ],
      }),
    );
    expect(datos.jornales).toBe('1.00');
    expect(datos.jornalesConIgss).toBeNull();
    expect(datos.trabajadores).toEqual([{ jornaleroId: 'a', jornales: '1.00' }]);
  });

  it('las horas de máquina solo viajan si hay máquina', () => {
    expect(datosDeLabor(completa({ horasDeMaquina: '3' })).horasDeMaquina).toBeNull();
    expect(datosDeLabor(completa({ activoFijoId: 'm-1', horasDeMaquina: '3' })).horasDeMaquina).toBe('3');
  });
});

describe('antes de guardar', () => {
  it('dice qué falta, en este orden', () => {
    expect(faltaParaGuardar(completa({ cicloId: null }))).toBe('Elija el ciclo.');
    expect(faltaParaGuardar(completa({ tipoDeLaborId: null }))).toBe('Elija la labor.');
    expect(faltaParaGuardar(completa({ conDetalle: true, trabajadores: [trabajadorNuevo(1)] }))).toBe(
      'Elija el jornalero de cada renglón o quite el renglón.',
    );
    expect(
      faltaParaGuardar(completa({ conDetalle: true, trabajadores: [{ clave: 1, jornaleroId: 'a', jornales: '0' }] })),
    ).toBe('Cada trabajador lleva al menos medio jornal.');
    expect(faltaParaGuardar(completa())).toBeNull();
  });
});

describe('«Otra igual»', () => {
  it('conserva ciclo, parcela, fecha y labor, y vuelve a empezar lo demás', () => {
    const siguiente = otraIgual(completa({ parcelaId: 'p-1', jornales: '4', observaciones: 'x' }));
    expect(siguiente).toMatchObject({
      cicloId: 'ciclo-1',
      parcelaId: 'p-1',
      fecha: '2026-12-09',
      tipoDeLaborId: 'tipo-1',
      jornales: '0',
      observaciones: '',
    });
  });
});

describe('aviso de IGSS', () => {
  it('nombra una sola vez a quien no está afiliado', () => {
    const jornaleros = [
      { id: 'a', nombre: 'Ana', afiliadoIgss: true },
      { id: 'b', nombre: 'Beto', afiliadoIgss: false },
    ];
    const trabajadores = [
      { clave: 1, jornaleroId: 'a', jornales: '1' },
      { clave: 2, jornaleroId: 'b', jornales: '1' },
      { clave: 3, jornaleroId: 'b', jornales: '1' },
    ];
    expect(nombresSinIgss(trabajadores, jornaleros)).toEqual(['Beto']);
  });
});

describe('jornales que se anotan en El día de la cuadrilla', () => {
  it('rigen desde la fecha de la instalación', () => {
    expect(seAnotanEnElDia('2027-01-01', '2027-01-01')).toBe(true);
    expect(seAnotanEnElDia('2026-12-31', '2027-01-01')).toBe(false);
    expect(seAnotanEnElDia('2027-01-01', null)).toBe(false);
  });

  it('la labor viaja sin jornales ni tarifa y conserva la máquina y el área', () => {
    const datos = datosDeLabor(sinJornales(completa({ jornales: '3', tarifa: '100', areaTrabajadaM2: '500' })));

    expect(datos).toMatchObject({ jornales: '0.00', jornalesConIgss: '0.00', tarifa: null, trabajadores: [] });
    expect(datos.areaTrabajadaM2).toBe('500');
  });
});

describe('jornales que no son medios o son negativos (NUM-2)', () => {
  it.each([
    ['1.3', 'de medio en medio'],
    ['-2', 'signo menos'],
    ['1,5', 'la coma solo separa miles'],
    ['10001', 'máximo es 10,000'],
  ])('«%s» no se redondea: no deja guardar y dice por qué', (escrito, motivo) => {
    expect(errorDeJornales(escrito)).toContain(motivo);
    expect(faltaParaGuardar(completa({ jornales: escrito }))).toContain(motivo);
    expect(faltaParaGuardar(completa({ jornalesConIgss: escrito }))).toContain('Jornales con IGSS');
  });

  it('en el detalle dice de qué trabajador es', () => {
    const trabajadores = [{ ...trabajadorNuevo(1), jornaleroId: 'j1', jornales: '1.3' }];
    expect(faltaParaGuardar(completa({ conDetalle: true, trabajadores }))).toMatch(/^Jornales de 1: /);
  });

  it('los botones no reemplazan lo mal escrito', () => {
    expect(sumarMedio('1.3', 1)).toBe('1.3');
    expect(sumarMedio('-2', -1)).toBe('-2');
  });
});
