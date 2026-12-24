import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DocumentoConciliatorio } from '../../servicios/reportes.api';
import { comoSeAsento, resumenDeLoConciliado } from './conciliatorias-de-cuadraturas';

const documento: DocumentoConciliatorio = {
  partidaId: 'p',
  numero: 7,
  descripcion: 'Factura VIVO-1',
  tipo: 'asentada_despues',
  fechaDelHecho: '2026-11-15',
  fecha: '2026-12-01',
  fechaDeAnulacion: null,
  monto: '-112.00',
};

beforeEach(() => setActivePinia(createPinia()));

/** El formato de montos separa la Q con un espacio que no se parte. */
const resumen = (documentos: number, monto: string): string =>
  resumenDeLoConciliado({ conciliado: { documentos, monto } }).replaceAll(/\s/g, ' ');

describe('resumenDeLoConciliado', () => {
  it('dice cuánto y de cuántos documentos', () => {
    expect(resumen(1, '112.00')).toBe('Hay Q 112.00 de 1 documento asentado después.');
    expect(resumen(2, '1200.00')).toBe('Hay Q 1,200.00 de 2 documentos asentados después.');
  });

  it('no dice nada si no hay', () => {
    expect(resumen(0, '0.00')).toBe('');
  });
});

describe('comoSeAsento', () => {
  it('da las dos fechas según el tipo', () => {
    expect(comoSeAsento(documento)).toBe('Del 15/11/2026, asentado el 01/12/2026');
    expect(comoSeAsento({ ...documento, tipo: 'anulada_despues', fechaDeAnulacion: '2026-12-10' })).toBe(
      'Del 15/11/2026, anulado el 10/12/2026',
    );
  });
});
