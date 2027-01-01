import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { AVISO_DE_MAS, avisoDe, normalDe, resumenDeRendimiento, rindioDe, tonoDe } from './resumen-de-rendimiento';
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

    expect(resumen.titular).toBe('1 de 3 lotes que se pueden comparar rindió menos de lo normal');
    expect(resumen.tono).toBe('rojo');
    expect(resumen.alertas).toEqual([
      {
        ordenId: 'o1',
        titulo: 'Lote 14 del 31/12/2026',
        receta: 'Queso',
        texto: '4.00 litros por libra de queso. Lo normal: 3.50',
      },
    ]);
    expect(resumen.aclaraciones).toEqual(['1 lote rindió un poco menos, dentro de lo que se acepta sin preguntar.']);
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

  it('cuenta solo sobre los que se pueden comparar', () => {
    const sinNormal = fila({ semaforo: null, normal: null, sinJuicio: 'sin_normal' });
    const filas = [fila(), fila({ semaforo: 'igual' }), sinNormal, sinNormal];

    expect(resumenDeRendimiento(filas).titular).toBe('1 de 2 lotes que se pueden comparar rindió menos de lo normal');
    expect(resumenDeRendimiento([fila(), sinNormal]).titular).toBe(
      'El único lote que se puede comparar rindió menos de lo normal',
    );
  });

  it('no manda a la receta cuando falta una conversión o se midió de otra forma', () => {
    const resumen = resumenDeRendimiento([
      fila({ semaforo: null, real: null, sinJuicio: 'sin_conversion' }),
      fila({ semaforo: null, normal: null, sinJuicio: 'otra_medida' }),
    ]);

    expect(resumen.titular).toBe('Ningún lote se puede comparar con lo normal');
    expect(resumen.aclaraciones).toEqual([
      '1 lote no se puede comparar: se midió de otra forma que su receta.',
      '1 lote no se puede comparar: a un artículo le falta la conversión de unidad (vea las notas).',
    ]);
  });

  it('rendir mucho más pide revisar, en color de aviso', () => {
    const demas = fila({ semaforo: 'mucho_mas', real: '3', diferencia: 'usó 0.50 litros menos por libra' });
    const resumen = resumenDeRendimiento([demas, fila({ semaforo: 'igual' })]);

    expect([resumen.tono, tonoDe(demas), avisoDe(demas)]).toEqual(['trigo', 'trigo', AVISO_DE_MAS]);
    expect(resumen.titular).toBe('Ningún lote rindió menos de lo normal');
    expect(resumen.revisar[0]!.texto).toContain('Usó 0.50 litros menos por libra');
    expect(avisoDe(fila({ semaforo: 'mas' }))).toBeNull();
    // Sirve a cualquier receta y rubro: no habla de la quesería.
    expect(AVISO_DE_MAS).toBe('Revise que lo que entró y lo que salió esté bien medido y anotado.');
  });
});
