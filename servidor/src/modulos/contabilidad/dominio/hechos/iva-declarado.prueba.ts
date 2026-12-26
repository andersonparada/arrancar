import { describe, expect, it } from 'vitest';
import type { LineaDePartida } from '../linea-de-partida.js';
import { conElIvaDeclarado } from './iva-declarado.js';
import type { CancelacionPlanificada } from './plan-de-hecho.js';

const plan = (periodoDeclarado: boolean): CancelacionPlanificada => ({
  fechaDelHecho: '2026-03-05',
  origen: { modulo: 'libro-de-compras.documentos', documentoId: 'doc-1' },
  cancelacion: { forma: 'cancelar', sinVeto: true, ajustes: { periodoDeclarado } },
  motivo: 'Documento anulado',
});
const partida = (rol: LineaDePartida['rol']) => ({ lineas: [{ rol } as LineaDePartida] });

describe('la baja de un documento con IVA declarado', () => {
  it('se reversa si alguna de sus partidas acreditó el IVA', () => {
    const resultado = conElIvaDeclarado(plan(true), [partida('proveedores'), partida('iva_credito_fiscal')]);

    expect(resultado.cancelacion).toEqual({ forma: 'reversar', ajustes: { periodoDeclarado: true } });
  });

  it('sin línea de IVA crédito se deshace como siempre', () => {
    expect(conElIvaDeclarado(plan(true), [partida('proveedores')])).toEqual(plan(true));
  });

  it('sin declaración se deshace como siempre', () => {
    expect(conElIvaDeclarado(plan(false), [partida('iva_credito_fiscal')])).toEqual(plan(false));
  });
});
