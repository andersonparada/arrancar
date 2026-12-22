import { describe, expect, it } from 'vitest';
import { ReglaDeMejoraAnulada } from './activos-fijos-mejoras.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const anulada = (excesoContableCentavos: number) =>
  new ReglaDeMejoraAnulada().planear(
    evento('activos-fijos.mejora_anulada', {
      empresaId: 'empresa-1',
      activoId: 'activo-1',
      claseId: 'clase-1',
      mejoraId: 'mejora-1',
      clase: 'costo_posterior',
      fecha: '2026-05-05',
      periodo: '2026-05-01',
      excesoContableCentavos,
      excesoFiscalCentavos: 10_000,
    }),
  );

describe('anular una nota de crédito que dejó exceso (CT-ORI-e)', () => {
  it('devuelve el exceso: otros ingresos contra la depreciación acumulada de la clase', () => {
    const plan = anulada(250_000);

    expect(lineasDe(plan)).toEqual([
      { rol: 'otros_ingresos', debe: 250_000, haber: 0 },
      { rol: 'depreciacion_acumulada', llave: 'clase-1', debe: 0, haber: 250_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('el cargo depende de dónde quedó la partida de la nota, que no es su alta', () => {
    const plan = anulada(250_000);
    if (plan.tipo !== 'partida') throw new Error('Se esperaba una partida.');
    const origen = { modulo: 'activos-fijos.mejoras', documentoId: 'mejora-1' };

    expect(plan.partida).toMatchObject({ fechaDelHecho: '2026-05-05', accesoria: true, origen });
    expect(plan.partida.segunElOrigen).toEqual({
      origen,
      lado: 'debe',
      ejercicioAnterior: [{ rol: 'ajustes_de_ejercicios_anteriores', debe: 250_000, haber: 0 }],
      recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', debe: 250_000, haber: 0 }],
    });
  });

  it('sin exceso no hay partida', () => {
    expect(anulada(0)).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-05-05' });
  });
});
