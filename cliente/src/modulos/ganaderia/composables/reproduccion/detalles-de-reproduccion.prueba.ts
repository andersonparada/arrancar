import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Diagnostico, Parto, Servicio } from '../../servicios/reproduccion.api';
import { detalleDeDiagnostico, detalleDeParto, detalleDeServicio } from './detalles-de-reproduccion';

describe('la historia de la hembra', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('el servicio dice el tipo y el toro (propio o ajeno)', () => {
    const base = { tipo: 'monta_natural', toroArete: null, toroExterno: null } as Servicio;
    expect(detalleDeServicio(base, 'bovino')).toBe('Monta natural');
    expect(detalleDeServicio({ ...base, toroArete: '88' }, 'bovino')).toBe('Monta natural · toro 88');
    expect(detalleDeServicio({ ...base, tipo: 'inseminacion', toroExterno: 'Pajilla 3' }, 'bovino')).toBe(
      'Inseminación · Pajilla 3',
    );
  });

  it('fuera de bovinos y búfalos no llama toro al padre', () => {
    const base = { tipo: 'monta_natural', toroArete: 'Pancho', toroExterno: null } as Servicio;
    expect(detalleDeServicio(base, 'equino')).toBe('Monta natural · macho Pancho');
  });

  it('el diagnóstico dice resultado, método y días', () => {
    const base = {
      resultado: 'prenada',
      metodo: 'ecografia',
      diasDeGestacion: 60,
      fechaProbableDeParto: null,
    } as Diagnostico;
    expect(detalleDeDiagnostico(base)).toBe('Preñada · Ecografía · 60 días de gestación');
    expect(detalleDeDiagnostico({ ...base, resultado: 'vacia', diasDeGestacion: null })).toBe('Vacía · Ecografía');
  });

  it('el parto dice tipo, crías y, si se anuló, el motivo', () => {
    const base = { tipo: 'normal', criasVivas: 1, criasMuertas: 0, motivoDeAnulacion: null } as Parto;
    expect(detalleDeParto(base)).toBe('Normal · 1 viva');
    expect(detalleDeParto({ ...base, criasVivas: 2, criasMuertas: 1, motivoDeAnulacion: 'Error' })).toBe(
      'Normal · 2 vivas · 1 muerta · anulado: Error',
    );
  });
});
