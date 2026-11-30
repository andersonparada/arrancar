import { describe, expect, it, vi } from 'vitest';
import type { ResultadoDeRegistro } from '../../servicios/dte-emitidos.api';
import { registrarPorTandas, textoDeLasTandas, textoDelAvance, textoDelCorte } from './registrar-por-tandas';

const ids = (cantidad: number): string[] => Array.from({ length: cantidad }, (_, i) => `id${i}`);
const aceptar = async (lote: string[]): Promise<ResultadoDeRegistro[]> =>
  lote.map((id) => ({ id, documentoId: `d-${id}`, avisos: [] }));

describe('registrar por tandas', () => {
  it('envía de a 100 y avisa el avance antes de cada tanda', async () => {
    const avances: string[] = [];
    const resultado = await registrarPorTandas(ids(250), aceptar, (a) => avances.push(textoDelAvance(a)));
    expect(resultado.resultados).toHaveLength(250);
    expect(resultado.corte).toBeNull();
    expect(avances).toEqual([
      'Registrando la tanda 1 de 3: 0 de 250 documentos.',
      'Registrando la tanda 2 de 3: 100 de 250 documentos.',
      'Registrando la tanda 3 de 3: 200 de 250 documentos.',
    ]);
  });

  it('una fila con error no detiene el envío', async () => {
    const conError = async (lote: string[]): Promise<ResultadoDeRegistro[]> =>
      lote.map((id) => ({ id, error: { codigo: 'dte_sin_concepto', mensaje: 'Falta' } }));
    const resultado = await registrarPorTandas(ids(150), conError, () => undefined);
    expect(resultado.resultados).toHaveLength(150);
    expect(resultado.corte).toBeNull();
  });

  it('si una tanda falla se detiene y dice qué quedó sin confirmar', async () => {
    const enviar = vi.fn(aceptar).mockImplementationOnce(aceptar).mockRejectedValueOnce(new Error('Sin conexión'));
    const resultado = await registrarPorTandas(ids(250), enviar, () => undefined);
    expect(resultado.resultados).toHaveLength(100);
    expect(resultado.corte).toMatchObject({ tanda: 2, tandas: 3, mensaje: 'Sin conexión' });
    expect(resultado.corte?.sinConfirmar).toHaveLength(150);
    expect(resultado.corte?.deLaTandaQueFallo).toHaveLength(100);
    expect(enviar).toHaveBeenCalledTimes(2);
  });

  it('explica el corte con lo registrado y lo pendiente', () => {
    const corte = { tanda: 2, tandas: 3, mensaje: 'Sin conexión', sinConfirmar: ids(150), deLaTandaQueFallo: ids(100) };
    const lineas = textoDelCorte(corte, 100);
    expect(lineas[0]).toContain('tanda 2 de 3');
    expect(lineas[1]).toContain('100 documentos');
    expect(lineas[2]).toContain('150 documentos');
  });

  it('avisa las tandas solo si son más de una', () => {
    expect(textoDeLasTandas(100)).toBeNull();
    expect(textoDeLasTandas(101)).toBe('Se envían en 2 tandas de hasta 100.');
  });
});
