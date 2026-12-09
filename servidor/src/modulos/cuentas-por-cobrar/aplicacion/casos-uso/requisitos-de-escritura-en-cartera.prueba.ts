import { describe, expect, it } from 'vitest';
import { AnularPorAviso } from './avisos/anular-por-aviso.js';
import { RecibirDocumento } from './recibir-documento.js';

const sinDependencias = { guardia: undefined } as never;

describe('lo que escribe en la cartera toma el candado compartido (§24.3)', () => {
  it('recibir_documento y anular por aviso declaran segun-operacion, no exento', () => {
    expect(new RecibirDocumento(sinDependencias).requisito.tipo).toBe('segun-operacion');
    expect(new AnularPorAviso(sinDependencias).requisito.tipo).toBe('segun-operacion');
  });
});
