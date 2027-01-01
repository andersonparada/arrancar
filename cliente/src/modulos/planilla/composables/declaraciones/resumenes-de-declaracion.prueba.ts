import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CONSECUENCIAS_DE_ANULAR_EL_PAGO_DE_ISR,
  consecuenciasDeAnularLaDeclaracion,
  resumenDePagar,
  resumenDePresentar,
} from './resumenes-de-declaracion';

beforeEach(() => setActivePinia(createPinia()));

describe('resúmenes de la declaración', () => {
  it('cuenta más consecuencias mientras más avanzada está la declaración', () => {
    expect(consecuenciasDeAnularLaDeclaracion('preparada')).toHaveLength(1);
    expect(consecuenciasDeAnularLaDeclaracion('presentada')).toHaveLength(2);
    expect(consecuenciasDeAnularLaDeclaracion('pagada').join(' ')).toContain('en el banco');
    expect(consecuenciasDeAnularLaDeclaracion('pagada').at(-1)).toContain('Esto no corrige lo presentado');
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

describe('el ISR ya pagado', () => {
  it('anular el pago no invita a anular lo que sí salió del banco', () => {
    expect(CONSECUENCIAS_DE_ANULAR_EL_PAGO_DE_ISR[1]).toContain('Si ya se pagó a la SAT, no lo anule');
  });

  it('antes de confirmar el pago va lo que hay que hablar con el contador', () => {
    const datos = { destino: 'de ISR retenido a la SAT', mes: '2026-12-01', monto: '750.00', cuenta: 'Banco' };

    expect(resumenDePagar({ ...datos, antes: 'Antes de pagar, hable.' })).toMatch(/^Antes de pagar, hable\. Se pagará/);
  });
});
