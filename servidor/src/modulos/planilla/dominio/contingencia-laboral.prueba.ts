import { describe, expect, it } from 'vitest';
import {
  AVISOS_DE_CONTINGENCIA,
  NATURALEZA_SUGERIDA,
  NATURALEZAS_DE_CONTINGENCIA,
  naturalezaDeLosAvisos,
  naturalezaDeUnAviso,
} from './contingencia-laboral.js';
import { TEXTOS_DE_CONTINGENCIA } from '../aplicacion/reportes/contingencia/textos-de-contingencia.js';

describe('naturaleza de los avisos de contingencia', () => {
  it('cada aviso tiene una naturaleza válida y un texto', () => {
    for (const aviso of AVISOS_DE_CONTINGENCIA) {
      expect(NATURALEZAS_DE_CONTINGENCIA, aviso).toContain(NATURALEZA_SUGERIDA[aviso]);
      expect(TEXTOS_DE_CONTINGENCIA[aviso], aviso).toBeTruthy();
    }
  });

  it('lo que ya nació se provisiona y lo que solo puede nacer se revela', () => {
    expect(NATURALEZA_SUGERIDA.relacion_terminada_sin_finiquito).toBe('obligacion');
    expect(NATURALEZA_SUGERIDA.indemnizacion_fuera_del_sistema).toBe('obligacion');
    expect(NATURALEZA_SUGERIDA.posible_contrato_indefinido).toBe('posible');
    expect(NATURALEZA_SUGERIDA.terminacion_con_posible_inamovilidad).toBe('posible');
  });

  it('la empresa puede cambiar la sugerencia, y un aviso desconocido es posible', () => {
    expect(naturalezaDeUnAviso('relacion_vencida', {})).toBe('posible');
    expect(naturalezaDeUnAviso('relacion_vencida', { relacion_vencida: 'obligacion' })).toBe('obligacion');
    expect(naturalezaDeUnAviso('otro_aviso', {})).toBe('posible');
  });

  it('una fila con varios códigos es obligación si alguno lo es', () => {
    const codigos = ['terminacion_antes_del_plazo', 'posible_contrato_indefinido'];

    expect(naturalezaDeLosAvisos(codigos, {})).toBe('obligacion');
    expect(naturalezaDeLosAvisos(['posible_contrato_indefinido'], {})).toBe('posible');
  });
});
