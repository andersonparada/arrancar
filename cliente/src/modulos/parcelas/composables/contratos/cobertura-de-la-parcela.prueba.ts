import { describe, expect, it } from 'vitest';
import type { ContratoQueCubre } from '../../servicios/contratos.api';
import { notaDeCobertura, tituloDeCobertura } from './cobertura-de-la-parcela';

const cubre = (cambios: Partial<ContratoQueCubre> = {}): ContratoQueCubre => ({
  contrato: { numero: 12, anioDeNumero: 2026, fechaDeInicio: '2026-09-01' } as ContratoQueCubre['contrato'],
  terrenoNombre: 'El Rosario',
  situacion: 'rige',
  mandaOtro: null,
  ...cambios,
});

describe('el contrato del terreno en la ficha de una división', () => {
  it('dice cuál la cubre y que no hace falta registrar otro', () => {
    expect(tituloDeCobertura(cubre())).toBe('Lo cubre el contrato 12-2026 de El Rosario');
    expect(notaDeCobertura(cubre())).toContain('solo si esta parcela se arrendó aparte');
  });

  it('con contrato propio dice cuál manda', () => {
    const nota = notaDeCobertura(cubre({ mandaOtro: { contratoId: 'x', numero: 20, hasta: null } }));

    expect(nota).toBe('Manda el contrato 20 en esta parcela, no este.');
  });

  it('no afirma que cubre uno que no ha empezado o está vencido', () => {
    expect(tituloDeCobertura(cubre({ situacion: 'por_empezar' }))).toMatch(/^Lo cubrirá/);
    expect(tituloDeCobertura(cubre({ situacion: 'vencido' }))).toMatch(/^Lo cubría/);
  });
});
