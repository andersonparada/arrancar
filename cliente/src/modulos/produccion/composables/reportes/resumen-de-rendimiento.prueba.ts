import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { normalDe, resumenDeRendimiento, rindioDe, tonoDe } from './resumen-de-rendimiento';
import type { FilaDeReporte } from '../../servicios/reportes.api';

const fila = (cambios: FilaDeReporte = {}): FilaDeReporte => ({
  ...{ ordenId: 'o1', lote: 14, fecha: '2026-12-31', receta: 'Queso', medida: 'litros por libra de queso' },
  ...{ real: '4', normal: '3.5', semaforo: 'menos' },
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('el vistazo del rendimiento', () => {
  it('dice cuántos lotes rindieron menos y cuáles, con sus cifras', () => {
    const resumen = resumenDeRendimiento([fila(), fila({ semaforo: 'igual' }), fila({ semaforo: 'un_poco_menos' })]);

    expect(resumen.titular).toBe('1 de 3 lotes rindió menos de lo normal');
    expect(resumen.tono).toBe('rojo');
    expect(resumen.alertas).toEqual([
      {
        ordenId: 'o1',
        titulo: 'Lote 14 del 31/12/2026',
        receta: 'Queso',
        texto: '4.00 litros por libra de queso. Lo normal: 3.50',
      },
    ]);
    expect(resumen.aclaraciones).toEqual([
      '1 lote rindió un poco menos, dentro de lo que su empresa acepta sin preguntar.',
    ]);
  });

  it('lo perdido también alerta, y sin lo normal no se juzga', () => {
    const perdido = fila({ semaforo: 'perdido', real: null, normal: null });
    const sinNormal = fila({ semaforo: null, normal: null });

    expect(resumenDeRendimiento([perdido]).titular).toBe('El lote rindió menos de lo normal');
    expect(rindioDe(perdido)).toBe('Se perdió todo');
    expect(resumenDeRendimiento([sinNormal]).tono).toBe('tierra');
    expect(resumenDeRendimiento([sinNormal, fila({ semaforo: 'mas' })]).aclaraciones[0]).toContain(
      '1 lote no se puede comparar',
    );
  });

  it('en peso se dice en porcentaje, y el color sale del juicio del servidor', () => {
    const canal = fila({ medida: '% aprovechado', real: '94.8', normal: '95', semaforo: 'un_poco_menos' });

    expect([rindioDe(canal), normalDe(canal), tonoDe(canal)]).toEqual([
      '94.80 % aprovechado',
      'Lo normal: 95.00 %',
      'trigo',
    ]);
  });
});
