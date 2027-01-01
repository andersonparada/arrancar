import { describe, expect, it } from 'vitest';
import type { ResultadoDeRegistro } from '../../servicios/dte-emitidos.api';
import { agruparAvisos, separarResultados, textoDeRegistrados, textoDelError } from './resultados-del-registro';

const resultados: ResultadoDeRegistro[] = [
  { id: 'a', documentoId: 'd1', avisos: ['El mes ya está declarado.'] },
  { id: 'b', error: { codigo: 'dte_sin_concepto', mensaje: 'Falta el concepto.' } },
  { id: 'c', documentoId: 'd3', avisos: ['El mes ya está declarado.', 'Otro aviso.'] },
];

describe('resultados del registro', () => {
  it('separa lo registrado de lo que falló', () => {
    const { registradas, conError } = separarResultados(resultados);
    expect(registradas.map(({ id }) => id)).toEqual(['a', 'c']);
    expect(conError.map(({ id }) => id)).toEqual(['b']);
  });

  it('agrega el camino para corregir cuando se conoce el error', () => {
    expect(textoDelError({ codigo: 'dte_sin_concepto', mensaje: 'Falta el concepto.' })).toContain('«Completar»');
    expect(textoDelError({ codigo: 'raro', mensaje: 'Algo pasó.' })).toBe('Algo pasó.');
  });

  it('lo que espera respuesta sobre una venta ya anotada va aparte', () => {
    const detalles = { ventas: [], mas: 0, delDia: null };
    const pregunta = { id: 'd', error: { codigo: 'factura_de_venta_anotada', mensaje: '¿Es?', detalles } };
    const { porContestar, conError } = separarResultados([...resultados, pregunta]);
    expect(porContestar.map(({ id }) => id)).toEqual(['d']);
    expect(conError.map(({ id }) => id)).toEqual(['b']);
  });

  it('cuenta en singular y plural', () => {
    expect(textoDeRegistrados(1)).toBe('Se registró 1 documento.');
    expect(textoDeRegistrados(3)).toBe('Se registraron 3 documentos.');
  });

  it('agrupa cada aviso una sola vez con los documentos que lo traen', () => {
    const titulos = new Map([
      ['a', 'FACT A-1'],
      ['c', 'FACT A-3'],
    ]);
    const { registradas } = separarResultados(resultados);
    expect(agruparAvisos(registradas, titulos)).toEqual([
      { aviso: 'El mes ya está declarado.', titulos: ['FACT A-1', 'FACT A-3'] },
      { aviso: 'Otro aviso.', titulos: ['FACT A-3'] },
    ]);
  });
});
