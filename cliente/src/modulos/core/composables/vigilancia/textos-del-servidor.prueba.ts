import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { fraseDelAviso } from './textos-del-servidor';

beforeEach(() => setActivePinia(createPinia()));

const vence = '2027-01-06T12:00:00.000Z';

describe('frases de los avisos del servidor', () => {
  it('el disco dice cuánto queda y, casi lleno, que es urgente', () => {
    const disco = { tipo: 'disco', porcentaje: 93, gigasLibres: 4.5 } as const;

    expect(fraseDelAviso({ ...disco, urgente: true })).toMatch(/^Urgente.*93 % ocupado, quedan 4.5 GB/);
    expect(fraseDelAviso({ ...disco, urgente: false })).toContain('se está llenando');
  });

  it('el certificado dice cuándo vence o que ya venció', () => {
    const frase = (dias: number) => fraseDelAviso({ tipo: 'certificado', vence, dias });

    expect(frase(9)).toContain('vence en 9 días');
    expect(frase(1)).toContain('vence mañana');
    expect(frase(0)).toContain('vence hoy');
    expect(frase(-1)).toContain('venció el');
  });

  it('a la empresa solo se le dice que soporte tiene que revisarlo', () => {
    expect(fraseDelAviso({ tipo: 'atencion' })).toBe('Soporte tiene que revisarlo.');
  });

  it('el desvío de la hora se dice en minutos o en horas', () => {
    expect(fraseDelAviso({ tipo: 'reloj', minutos: 30 })).toContain('difieren 30 minutos');
    expect(fraseDelAviso({ tipo: 'reloj', minutos: 1440 })).toContain('difieren 24 horas');
  });
});
