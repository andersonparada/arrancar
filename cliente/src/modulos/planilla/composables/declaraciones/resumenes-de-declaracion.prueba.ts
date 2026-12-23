import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { consecuenciasDeAnularLaDeclaracion, resumenDePagar, resumenDePresentar } from './resumenes-de-declaracion';

beforeEach(() => setActivePinia(createPinia()));

describe('resúmenes de la declaración', () => {
  it('cuenta más consecuencias mientras más avanzada está la declaración', () => {
    expect(consecuenciasDeAnularLaDeclaracion('preparada')).toHaveLength(1);
    expect(consecuenciasDeAnularLaDeclaracion('presentada')).toHaveLength(2);
    expect(consecuenciasDeAnularLaDeclaracion('pagada').join(' ')).toContain('en el banco');
  });

  it('el resumen de presentar dice el mes y el número', () => {
    const texto = resumenDePresentar({ mes: '2026-11-01', numero: 'PL-9' });
    expect(texto).toContain('noviembre de 2026');
    expect(texto).toContain('PL-9');
  });

  it('el resumen de pagar dice a quién y de dónde sale', () => {
    const texto = resumenDePagar({ destino: 'al IGSS', mes: '2026-11-01', monto: '1950.00', cuenta: 'Monetaria' });
    expect(texto).toContain('al IGSS');
    expect(texto).toContain('1,950.00');
    expect(texto).toContain('Monetaria');
  });
});
