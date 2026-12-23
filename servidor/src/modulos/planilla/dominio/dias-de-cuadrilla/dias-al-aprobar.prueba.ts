import { describe, expect, it } from 'vitest';
import { exigirDiasCompletos, exigirDiasParaAprobar, type PendienteDeUnDia } from './dias-al-aprobar.js';

const falta = (pendiente: PendienteDeUnDia['pendiente'], llave: string): PendienteDeUnDia => ({
  diaId: 'd',
  cuadrilla: 'Corte',
  fecha: '2026-03-02',
  trabajadorId: llave,
  llave,
  pendiente,
});

describe('lo que de los días detiene la planilla', () => {
  it('cuenta cada cosa una vez y la dice en una sola frase', () => {
    const pendientes = [
      falta('sin_precio', 'caja'),
      falta('sin_precio', 'caja'),
      falta('sin_precio', 'saco'),
      falta('sin_cantidad', 'r1'),
      falta('sin_labor', 'a1'),
    ];

    expect(() => exigirDiasCompletos('calcular', pendientes)).toThrow(
      'No se puede calcular: faltan 2 precios, 1 cantidad y 1 persona sin labor.',
    );
    expect(() => exigirDiasCompletos('calcular', [falta('sin_jornal', 'a')])).toThrow('falta 1 persona sin jornal');
  });

  it('las revisiones dejan calcular y no dejan aprobar', () => {
    const revision = [falta('sin_atender', 'v1')];

    expect(() => exigirDiasCompletos('calcular', revision)).not.toThrow();
    expect(() => exigirDiasParaAprobar(revision)).toThrow('1 cosa por revisar');
    expect(() => exigirDiasParaAprobar([falta('sin_calcular', 'a')])).toThrow('vuelva a calcular');
    expect(() => exigirDiasParaAprobar([])).not.toThrow();
  });
});
