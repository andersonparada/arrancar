import { describe, expect, it } from 'vitest';
import { asuetosDeFiestasLocales, asuetosDeLaPersona } from './asuetos-por-fiesta-local.js';
import type { LineaCalculada } from './calculo/salida.js';
import { costoDelRecibo } from './reparto-de-costo.js';
import { avisosDeLaFicha, totalesDeLaPlanilla } from './totales-de-planilla.js';

const RECIBO = {
  devengado: 55_000,
  descuentos: 3_000,
  neto: 52_000,
  aportes: 7_000,
  provisiones: 4_000,
  lineas: [],
};

describe('costoDelRecibo', () => {
  it('imputa lo devengado como salarial y los aportes con las provisiones como cargas, en centavos', () => {
    const costo = costoDelRecibo(RECIBO, { destino: 'produccion', localidadId: 'loc', departamentoId: '01' });

    expect(costo).toEqual({
      destino: 'produccion',
      localidadDeDestinoId: 'loc',
      departamentoId: '01',
      salarial: 55_000,
      cargas: 11_000,
    });
  });
});

describe('costoDelRecibo con un reintegro', () => {
  it('el reintegro de un descuento no es costo', () => {
    const lineas = [{ naturaleza: 'reintegro_de_descuento', monto: 30_000 } as LineaCalculada];

    const costo = costoDelRecibo(
      { ...RECIBO, lineas },
      { destino: 'produccion', localidadId: 'loc', departamentoId: null },
    );

    expect(costo.salarial).toBe(25_000);
  });
});

describe('totalesDeLaPlanilla', () => {
  it('suma los recibos en centavos y los entrega como texto con dos decimales', () => {
    const totales = totalesDeLaPlanilla([RECIBO, { ...RECIBO, devengado: 12_345, neto: 12_345 }]);

    expect(totales).toEqual({
      totalDevengado: '673.45',
      totalDescuentos: '60.00',
      totalNeto: '643.45',
      totalAportes: '140.00',
      totalProvisiones: '80.00',
    });
  });

  it('sin recibos queda en cero', () => {
    expect(totalesDeLaPlanilla([]).totalNeto).toBe('0.00');
  });
});

describe('avisosDeLaFicha', () => {
  it('avisa de los datos incompletos y del pago mensual a un trabajador manual', () => {
    const avisos = avisosDeLaFicha({ datosIncompletos: true, claseDeTrabajo: 'manual' }, 'mensual');

    expect(avisos.map(({ codigo }) => codigo)).toEqual(['datos_incompletos', 'periodo_de_pago_mayor_al_legal']);
  });

  it('no avisa de nada cuando la ficha está completa y el plazo es legal', () => {
    expect(avisosDeLaFicha({ datosIncompletos: false, claseDeTrabajo: 'manual' }, 'semanal')).toEqual([]);
  });
});

describe('asuetos de las fiestas locales', () => {
  const periodo = { desde: '2026-08-10', hasta: '2026-08-16' };
  const patronal = {
    nombre: 'Feria patronal',
    medioDia: false,
    repeticion: 'anual' as const,
    mes: 8,
    dia: 15,
    fecha: null,
  };

  it('pone la fiesta anual que cae en el período, con su origen', () => {
    expect(asuetosDeFiestasLocales([patronal], periodo)).toEqual([
      { fecha: '2026-08-15', nombre: 'Feria patronal', medioDia: false, aplicaA: 'todos', origen: 'fiesta_local' },
    ]);
  });

  it('una fiesta de fecha única del año reemplaza a la anual de ese mismo año', () => {
    const unica = { ...patronal, repeticion: 'unica' as const, mes: null, dia: null, fecha: '2026-08-14' };

    const asuetos = asuetosDeFiestasLocales([patronal, unica], periodo);

    expect(asuetos.map(({ fecha }) => fecha)).toEqual(['2026-08-14']);
  });

  it('no repite el día que la ley ya declara asueto', () => {
    const deLey = [
      { fecha: '2026-08-15', nombre: 'Asunción', medioDia: false, aplicaA: 'todos' as const, origen: 'ley' as const },
    ];

    const asuetos = asuetosDeLaPersona(deLey, { fiestas: [patronal], periodo });

    expect(asuetos).toHaveLength(1);
    expect(asuetos[0]!.origen).toBe('ley');
  });

  it('el asueto solo de las madres (10 de mayo) alcanza a quien es madre y a nadie más', () => {
    const mayo = { desde: '2026-05-01', hasta: '2026-05-31' };
    const deLey = [
      {
        fecha: '2026-05-01',
        nombre: 'Día del Trabajo',
        medioDia: false,
        aplicaA: 'todos' as const,
        origen: 'ley' as const,
      },
      {
        fecha: '2026-05-10',
        nombre: 'Día de la Madre',
        medioDia: false,
        aplicaA: 'madres' as const,
        origen: 'ley' as const,
      },
    ];

    const deLaMadre = asuetosDeLaPersona(deLey, { fiestas: [], periodo: mayo, esMadre: true });
    const deOtra = asuetosDeLaPersona(deLey, { fiestas: [], periodo: mayo, esMadre: false });

    expect(deLaMadre.map(({ fecha }) => fecha)).toEqual(['2026-05-01', '2026-05-10']);
    expect(deOtra.map(({ fecha }) => fecha)).toEqual(['2026-05-01']);
  });
});
