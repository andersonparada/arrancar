import { describe, expect, it } from 'vitest';
import type { Pesaje } from '../../servicios/pesajes.api';
import type { PesajeDeLote } from '../../servicios/pesajes-de-lote.api';
import { datosDeEdicionDePesaje, pesajeNuevo, pesajeParaCorregir } from './edicion-de-pesaje';
import {
  datosDePesajeDeLote,
  cabezasPropuestas,
  pesajeDeLoteNuevo,
  pesajeDeLoteParaCorregir,
  promedioEscrito,
  queFaltaDelPesajeDeLote,
} from './edicion-de-pesaje-de-lote';

describe('pesaje de un animal', () => {
  it('uno nuevo parte con la fecha dada y sin peso', () => {
    expect(pesajeNuevo('2026-12-01')).toMatchObject({ abierta: true, id: null, fecha: '2026-12-01', peso: '' });
  });

  it('al corregir muestra el peso en la unidad de la empresa y al enviar lo vuelve a kilos', () => {
    const pesaje = {
      id: 'p',
      fecha: '2026-11-01',
      pesoKg: '200.00',
      metodo: 'cinta',
      condicionCorporal: '3.5',
    } as Pesaje;
    const edicion = pesajeParaCorregir(pesaje, 'lb');
    expect(edicion.peso).toBe('440.92');
    expect(datosDeEdicionDePesaje(edicion, 'lb')).toEqual({
      fecha: '2026-11-01',
      pesoKg: '200.00',
      metodo: 'cinta',
      condicionCorporal: '3.5',
    });
  });

  it('un peso vacío no se envía y la condición se manda como se escribió', () => {
    expect(datosDeEdicionDePesaje(pesajeNuevo('2026-12-01'), 'kg')).toBeNull();
    const edicion = { ...pesajeNuevo('2026-12-01'), peso: '300', condicionCorporal: '3.5' };
    expect(datosDeEdicionDePesaje(edicion, 'kg')?.condicionCorporal).toBe('3.5');
  });
});

describe('pesaje de un lote', () => {
  it('propone pesar todas las cabezas del lote', () => {
    expect(pesajeDeLoteNuevo(48, '2026-12-01').cabezasPesadas).toBe('48');
    expect(pesajeDeLoteNuevo(0, '2026-12-01').cabezasPesadas).toBe('');
    // Un lote por cabezas se pesa por muestra: no se proponen todas.
    expect(cabezasPropuestas(100, true)).toBe(0);
    expect(cabezasPropuestas(48, false)).toBe(48);
  });

  it('calcula el promedio por cabeza con lo escrito', () => {
    const edicion = { ...pesajeDeLoteNuevo(10, '2026-12-01'), pesoTotal: '2000' };
    expect(promedioEscrito(edicion, 'kg')).toBe(200);
    expect(promedioEscrito({ ...edicion, cabezasPesadas: '0' }, 'kg')).toBeNull();
  });

  it('manda kilos y rechaza cabezas que no son un entero positivo', () => {
    const edicion = { ...pesajeDeLoteNuevo(10, '2026-12-01'), pesoTotal: '4409.24', observaciones: ' ' };
    expect(datosDePesajeDeLote(edicion, 'lb')).toEqual({
      fecha: '2026-12-01',
      cabezasPesadas: 10,
      pesoTotalKg: '2000.00',
      observaciones: null,
    });
    expect(datosDePesajeDeLote({ ...edicion, cabezasPesadas: '2.5' }, 'lb')).toBeNull();
  });

  it('dice qué falta y recupera lo guardado al corregir', () => {
    expect(queFaltaDelPesajeDeLote(pesajeDeLoteNuevo(0, '2026-12-01'), 'kg')).toMatch(/cabezas/);
    expect(queFaltaDelPesajeDeLote(pesajeDeLoteNuevo(5, '2026-12-01'), 'kg')).toMatch(/peso total/);
    const guardado = { id: 'x', fecha: '2026-11-01', cabezasPesadas: 8, pesoTotalKg: '1600.00', observaciones: null };
    expect(pesajeDeLoteParaCorregir(guardado as PesajeDeLote, 'kg')).toMatchObject({ id: 'x', pesoTotal: '1600' });
  });
});
