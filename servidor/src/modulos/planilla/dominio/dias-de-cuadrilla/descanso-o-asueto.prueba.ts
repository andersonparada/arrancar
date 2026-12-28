import { describe, expect, it } from 'vitest';
import { asuetosDeLaPersona } from '../asuetos-por-fiesta-local.js';
import { descansoDelDia, seTrabajoEnDescanso } from './descanso-o-asueto.js';

/** La semana empieza el lunes: el 2 de marzo de 2026 es la fecha ancla. */
const semana = { fechaAncla: '2026-03-02', asuetos: [], diasTrabajados: 0 };

describe('asueto o descanso de una persona', () => {
  it('es descanso el último día de su semana y el que sigue a seis trabajados', () => {
    expect(descansoDelDia({ ...semana, fecha: '2026-03-07' })).toBe('no');
    expect(descansoDelDia({ ...semana, fecha: '2026-03-08' })).toBe('si');
    expect(descansoDelDia({ ...semana, fecha: '2026-03-07', diasTrabajados: 6 })).toBe('si');
  });

  it('el medio asueto solo cuenta pasado el medio día', () => {
    const asuetos = [{ fecha: '2026-12-24', medioDia: true }];
    const descanso = descansoDelDia({ ...semana, asuetos, fecha: '2026-12-24' });

    expect(descanso).toBe('mas_de_medio_dia');
    expect(seTrabajoEnDescanso(descanso, 5000)).toBe(false);
    expect(seTrabajoEnDescanso(descanso, 10_000)).toBe(true);
  });
});

describe('asuetos del día con los de la empresa', () => {
  const anual = (mes: number, dia: number, medioDia = false) => ({
    nombre: 'Anual',
    medioDia,
    repeticion: 'anual' as const,
    mes,
    dia,
    fecha: null,
  });
  const unico = { ...anual(1, 1), repeticion: 'unica' as const, mes: null, dia: null, fecha: '2026-05-15' };
  const descansoCon = (
    fecha: string,
    datos: { fiestas?: ReturnType<typeof anual>[]; deLaEmpresa: (ReturnType<typeof anual> | typeof unico)[] },
    deLey: Parameters<typeof asuetosDeLaPersona>[0] = [],
  ) => {
    const periodo = { desde: fecha, hasta: fecha };
    const fiestas = (datos.fiestas ?? []).map((fiesta) => ({ ...fiesta, localidadId: 'finca' }));
    const deLaEmpresa = datos.deLaEmpresa.map((asueto) => ({ ...asueto, localidadId: null }));
    const asuetos = asuetosDeLaPersona(deLey, { localidadId: 'finca', fiestas, deLaEmpresa, periodo });
    return descansoDelDia({ ...semana, fecha, asuetos });
  };

  it('el asueto único de la empresa no quita la fiesta anual de la localidad ni los anuales de la empresa', () => {
    const datos = { fiestas: [anual(7, 24)], deLaEmpresa: [unico, anual(9, 17)] };

    expect(descansoCon('2026-05-15', datos)).toBe('si');
    expect(descansoCon('2026-07-24', datos)).toBe('si');
    expect(descansoCon('2026-09-17', datos)).toBe('si');
  });

  it('una fiesta local de fecha única no quita los anuales de la empresa', () => {
    const local = { ...unico, fecha: '2026-07-24' } as unknown as ReturnType<typeof anual>;

    expect(descansoCon('2026-09-17', { fiestas: [local], deLaEmpresa: [anual(9, 17)] })).toBe('si');
  });

  it('el día entero de la empresa manda sobre el medio asueto de ley', () => {
    const deLey = [
      { fecha: '2026-12-24', nombre: 'Nochebuena', medioDia: true, aplicaA: 'todos' as const, origen: 'ley' as const },
    ];

    expect(descansoCon('2026-12-24', { deLaEmpresa: [anual(12, 24)] }, deLey)).toBe('si');
    expect(descansoCon('2026-12-24', { deLaEmpresa: [anual(12, 24, true)] }, deLey)).toBe('mas_de_medio_dia');
  });

  it('dos asuetos en una fecha son uno solo, de día entero si alguno lo es, y concedido si es de la empresa', () => {
    const periodo = { desde: '2026-12-24', hasta: '2026-12-24' };
    const deLey = [
      { fecha: '2026-12-24', nombre: 'Nochebuena', medioDia: true, aplicaA: 'todos' as const, origen: 'ley' as const },
    ];
    const deLaEmpresa = [{ ...anual(12, 24), localidadId: null }];

    const asuetos = asuetosDeLaPersona(deLey, { localidadId: 'finca', fiestas: [], deLaEmpresa, periodo });

    expect(asuetos).toEqual([{ ...deLey[0], medioDia: false, concedido: true }]);
  });

  it('el de otra localidad no le toca y el inactivado vale solo para antes de inactivarlo', () => {
    const periodo = { desde: '2026-09-01', hasta: '2026-09-30' };
    const ajeno = { ...anual(9, 10), localidadId: 'otra' };
    const inactivado = { ...anual(9, 5), localidadId: null, inactivoDesde: '2026-09-15' };
    const posterior = { ...anual(9, 20), localidadId: null, inactivoDesde: '2026-09-15' };

    const asuetos = asuetosDeLaPersona([], {
      localidadId: 'finca',
      fiestas: [],
      deLaEmpresa: [ajeno, inactivado, posterior],
      periodo,
    });

    expect(asuetos.map(({ fecha }) => fecha)).toEqual(['2026-09-05']);
  });
});
