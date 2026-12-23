import { describe, expect, it } from 'vitest';
import type { Perdida } from '../../servicios/perdidas.api';
import {
  actaNueva,
  declaracionDelActa,
  opcionesDeSoporteDelActa,
  problemaDelActa,
  resumenDelActa,
} from './edicion-de-acta';

const perdida = (cambios: Partial<Perdida> = {}) =>
  ({ anio: 2026, numero: 2, soporte: 'ninguno', tieneActa: false, ...cambios }) as Perdida;

const archivo = (type: string, size = 100) => ({ type, size, name: 'acta' }) as File;

describe('el acta de una pérdida', () => {
  it('se abre sin archivo y sin cambiar el soporte', () => {
    expect(actaNueva(perdida())).toMatchObject({ abierta: true, archivo: null, soporte: null, referencia: '' });
    expect(actaNueva().abierta).toBe(false);
  });

  it('con acta o denuncia no ofrece bajar a informe técnico', () => {
    const valores = (actual: Perdida['soporte']) => opcionesDeSoporteDelActa(actual).map(({ valor }) => valor);
    expect(valores('ninguno')).toEqual([null, 'acta_de_la_sat', 'acta_notarial', 'denuncia', 'informe_tecnico']);
    expect(valores('denuncia')).toEqual([null, 'acta_de_la_sat', 'acta_notarial', 'denuncia']);
  });

  it('dice cómo corregir el archivo', () => {
    expect(problemaDelActa(null)).toMatch(/Elija/);
    expect(problemaDelActa(archivo('image/heic'))).toMatch(/JPEG/);
    expect(problemaDelActa(archivo('application/pdf'))).toBeNull();
  });

  it('solo manda lo que se declaró', () => {
    expect(declaracionDelActa(actaNueva(perdida()))).toEqual({});
    expect(declaracionDelActa({ ...actaNueva(perdida()), soporte: 'denuncia', referencia: ' 45 ' })).toEqual({
      soporte: 'denuncia',
      referencia: '45',
    });
  });

  it('avisa del reemplazo y de la reclasificación solo cuando pasan', () => {
    const nueva = actaNueva(perdida());
    expect(resumenDelActa(nueva)).toMatch(/no quitar/);
    expect(resumenDelActa(nueva)).not.toMatch(/reclasifica/);
    expect(resumenDelActa({ ...nueva, soporte: 'acta_notarial' })).toMatch(/reclasifica/);
    const conActa = actaNueva(perdida({ tieneActa: true, soporte: 'denuncia' }));
    expect(resumenDelActa({ ...conActa, soporte: 'acta_notarial' })).toMatch(/no se borra/);
    expect(resumenDelActa({ ...conActa, soporte: 'acta_notarial' })).not.toMatch(/reclasifica/);
  });
});
