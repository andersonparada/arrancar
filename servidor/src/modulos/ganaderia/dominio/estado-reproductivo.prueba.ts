import { describe, expect, it } from 'vitest';
import { estadoReproductivo, type EventosParaElEstado } from './estado-reproductivo.js';

const sinEventos: EventosParaElEstado = {
  ultimoServicio: null,
  ultimoDiagnostico: null,
  ultimoParto: null,
  ultimoSecado: null,
};

describe('estadoReproductivo', () => {
  it('sin eventos está vacía', () => {
    expect(estadoReproductivo(sinEventos)).toBe('vacia');
  });

  it('con un servicio está servida', () => {
    expect(estadoReproductivo({ ...sinEventos, ultimoServicio: '2026-01-10' })).toBe('servida');
  });

  it('el diagnóstico posterior al servicio la deja preñada o vacía', () => {
    const base = { ...sinEventos, ultimoServicio: '2026-01-10' };

    const prenada = estadoReproductivo({ ...base, ultimoDiagnostico: { fecha: '2026-02-20', resultado: 'prenada' } });
    const vacia = estadoReproductivo({ ...base, ultimoDiagnostico: { fecha: '2026-02-20', resultado: 'vacia' } });

    expect(prenada).toBe('prenada');
    expect(vacia).toBe('vacia');
  });

  it('un diagnóstico dudoso no cambia el estado', () => {
    const estado = estadoReproductivo({
      ...sinEventos,
      ultimoServicio: '2026-01-10',
      ultimoDiagnostico: { fecha: '2026-02-20', resultado: 'dudosa' },
    });

    expect(estado).toBe('servida');
  });

  it('un servicio nuevo después de un diagnóstico vacío la deja servida', () => {
    const estado = estadoReproductivo({
      ...sinEventos,
      ultimoServicio: '2026-03-01',
      ultimoDiagnostico: { fecha: '2026-02-20', resultado: 'vacia' },
    });

    expect(estado).toBe('servida');
  });

  it('el parto la deja parida y el secado posterior, seca', () => {
    const parida = estadoReproductivo({
      ...sinEventos,
      ultimoServicio: '2025-01-10',
      ultimoParto: { fecha: '2026-01-05', tipo: 'normal' },
    });
    const seca = estadoReproductivo({
      ...sinEventos,
      ultimoParto: { fecha: '2026-01-05', tipo: 'normal' },
      ultimoSecado: '2026-11-01',
    });

    expect(parida).toBe('parida');
    expect(seca).toBe('seca');
  });

  it('un aborto o un nacido muerto la dejan vacía', () => {
    const aborto = estadoReproductivo({ ...sinEventos, ultimoParto: { fecha: '2026-01-05', tipo: 'aborto' } });
    const muerto = estadoReproductivo({ ...sinEventos, ultimoParto: { fecha: '2026-01-05', tipo: 'nacido_muerto' } });

    expect(aborto).toBe('vacia');
    expect(muerto).toBe('vacia');
  });

  it('el mismo día gana el evento que ocurre después: el secado sobre el parto', () => {
    const estado = estadoReproductivo({
      ...sinEventos,
      ultimoParto: { fecha: '2026-01-05', tipo: 'normal' },
      ultimoSecado: '2026-01-05',
    });

    expect(estado).toBe('seca');
  });
});
