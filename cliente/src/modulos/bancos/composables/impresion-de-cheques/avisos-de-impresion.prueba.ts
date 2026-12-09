import { describe, expect, it } from 'vitest';
import type { ChequeParaImprimir, VistaDeImpresion } from '../../servicios/tipos-de-impresion-de-cheques';
import { avisosClasificados, hayQueConfirmarAntesDeImprimir, haySinProbar, tipoDeAviso } from './avisos-de-impresion';

const cheque = (avisos: string[]) => ({ avisos }) as unknown as ChequeParaImprimir;
const vista = (avisos: string[], cheques: string[][]): VistaDeImpresion => ({
  avisos,
  cheques: cheques.map(cheque),
  loteId: null,
});

describe('tipo de aviso', () => {
  it('reconoce por qué no está probado el formato', () => {
    expect(tipoDeAviso('Nunca se hizo la prueba de alineación de este formato. Imprima la prueba…')).toBe('sin-probar');
    expect(tipoDeAviso('El formato de la cuenta cambió después de su prueba.')).toBe('sin-probar');
    expect(tipoDeAviso('El ajuste de la chequera A1-50 cambió después de su prueba.')).toBe('sin-probar');
    expect(tipoDeAviso('Adoptó la versión 3 de la base después de la prueba.')).toBe('sin-probar');
  });

  it('reconoce los avisos de la base de soporte', () => {
    expect(tipoDeAviso('Hay una versión nueva de la base de este formato. Su formato sigue con la versión 2.')).toBe(
      'base',
    );
    expect(tipoDeAviso('Soporte retiró esta base: puede seguir usándola.')).toBe('base');
  });

  it('lo demás es otro aviso', () => {
    expect(tipoDeAviso('Entre el 1 y el 4 faltan los cheques 2 a 3: el papel va en orden.')).toBe('otro');
  });
});

describe('avisos de la vista previa', () => {
  it('los junta sin repetir y pone primero lo que falta probar', () => {
    const sinProbar = 'Nunca se hizo la prueba de alineación de este formato.';
    const avisos = avisosClasificados(
      vista(
        ['Entre el 1 y el 4 faltan los cheques 2 a 3: el papel va en orden.'],
        [[sinProbar], [sinProbar, 'Soporte retiró esta base: x']],
      ),
    );
    expect(avisos.map((aviso) => aviso.tipo)).toEqual(['sin-probar', 'base', 'otro']);
    expect(avisos).toHaveLength(3);
  });

  it('conserva el orden dentro de cada clase', () => {
    const avisos = avisosClasificados(vista([], [['b otro', 'a otro']]));
    expect(avisos.map((aviso) => aviso.texto)).toEqual(['b otro', 'a otro']);
  });

  it('sin avisos no hay nada', () => {
    expect(avisosClasificados(vista([], [[]]))).toEqual([]);
    expect(haySinProbar([])).toBe(false);
  });

  it('sabe si hay que ofrecer la prueba', () => {
    expect(haySinProbar([{ texto: 'x', tipo: 'sin-probar' }])).toBe(true);
    expect(haySinProbar([{ texto: 'x', tipo: 'base' }])).toBe(false);
  });
});

describe('hayQueConfirmarAntesDeImprimir', () => {
  const sinProbar = [{ texto: 'x', tipo: 'sin-probar' as const }];
  it('pide confirmar solo en la primera impresión con formato sin probar', () => {
    expect(hayQueConfirmarAntesDeImprimir(sinProbar, 'por-registrar')).toBe(true);
    expect(hayQueConfirmarAntesDeImprimir(sinProbar, 'registrada')).toBe(false);
    expect(hayQueConfirmarAntesDeImprimir(sinProbar, 'ya-impresa')).toBe(false);
    expect(hayQueConfirmarAntesDeImprimir([], 'por-registrar')).toBe(false);
  });
});
