import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  anotadoAlPrincipio,
  antesYDespues,
  faltaParaAprobar,
  marcasDe,
  resumenDeLaCorreccion,
} from './textos-de-correccion';

const renglon = { nombre: 'Lomos', unidadNombre: 'Libra', cantidadAnterior: '45.0000', cantidadCorrecta: '40.0000' };

describe('textos de la corrección de peso', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('muestra antes y después', () => {
    expect(antesYDespues(renglon)).toBe('45.00 libras → 40.00 libras');
  });

  it('resume solo los productos cuyo peso cambia, no los que solo cambian de costo', () => {
    const igual = { ...renglon, nombre: 'Sebo', cantidadAnterior: '30', cantidadCorrecta: '30.0000' };
    const correccion = { renglones: [renglon, igual] } as Parameters<typeof resumenDeLaCorreccion>[0];
    expect(resumenDeLaCorreccion(correccion)).toBe('Lomos: 5.00 libras menos');
  });

  it('recuerda el peso original solo si ya se había corregido', () => {
    expect(anotadoAlPrincipio({ ...renglon, cantidadOriginal: '45' })).toBeNull();
    expect(anotadoAlPrincipio({ ...renglon, cantidadOriginal: '50' })).toBe('Al hacer el lote se anotó 50.00 libras.');
  });

  it('destaca que falta la boleta y que no la revisó otra persona', () => {
    const sin = { tieneBoleta: false, aprobadaPorElDueno: false, autoaprobada: false };
    expect(marcasDe(sin)).toEqual(['Sin boleta']);
    expect(marcasDe({ ...sin, aprobadaPorElDueno: true })).toEqual(['Sin boleta y sin otra persona']);
    expect(marcasDe({ ...sin, tieneBoleta: true, autoaprobada: true })).toEqual(['Autoaprobada']);
  });

  it('dice lo primero que falta para aprobar', () => {
    const correccion = {
      ...{ tieneBoleta: false, boletaObligatoria: false, aprobacion: { propia: true, puede: true } },
      avisos: [{ codigo: 'baja_el_peso', texto: '', confirma: 'errorDePeso' as const }],
    };
    const falta = (confirmaciones: object, motivo = '') =>
      faltaParaAprobar(correccion, { confirmaciones, motivo })?.campo ?? null;
    expect(falta({})).toBe('confirmaciones');
    expect(falta({ errorDePeso: true })).toBe('motivo');
    expect(falta({ errorDePeso: true }, 'Estoy solo')).toBeNull();
    expect(
      faltaParaAprobar({ ...correccion, boletaObligatoria: true }, { confirmaciones: {}, motivo: '' })?.campo,
    ).toBe('general');
  });
});
