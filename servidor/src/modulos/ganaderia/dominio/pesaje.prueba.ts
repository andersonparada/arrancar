import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { PesajeDeLoteInvalido, PesajeInvalido } from './errores-de-pesajes.js';
import { Pesaje, type DatosDePesaje } from './pesaje.js';
import { PesajeDeLote } from './pesaje-de-lote.js';
import { EventoFueraDeLaVida, exigirDentroDeLaVida } from './vida-del-animal.js';

const empresa = Identificador.nuevo<'Empresa'>();

const datos = (cambios: Partial<DatosDePesaje> = {}): DatosDePesaje => ({
  fecha: '2026-11-01',
  pesoKg: '412.50',
  metodo: 'bascula',
  condicionCorporal: '3.5',
  jornadaId: null,
  claveDeCaptura: null,
  ...cambios,
});

describe('Pesaje', () => {
  it('se registra con peso, método y condición corporal', () => {
    const pesaje = Pesaje.registrar(empresa, 'animal-1', datos()).instantanea();
    expect(pesaje).toMatchObject({ animalId: 'animal-1', pesoKg: '412.50', metodo: 'bascula', esAlDestete: false });
  });

  it.each(['0', '-5', 'abc', '', '100000', '12.345', '1e3'])('rechaza el peso %s', (pesoKg) => {
    expect(() => Pesaje.registrar(empresa, 'a', datos({ pesoKg }))).toThrow(PesajeInvalido);
  });

  it.each(['0.5', '5.5', '3.25', 'x'])('rechaza la condición corporal %s', (condicionCorporal) => {
    expect(() => Pesaje.registrar(empresa, 'a', datos({ condicionCorporal }))).toThrow(PesajeInvalido);
  });

  it('acepta los extremos de la condición corporal y que no se anote', () => {
    expect(() => Pesaje.registrar(empresa, 'a', datos({ condicionCorporal: '1' }))).not.toThrow();
    expect(() => Pesaje.registrar(empresa, 'a', datos({ condicionCorporal: '5.0' }))).not.toThrow();
    expect(() => Pesaje.registrar(empresa, 'a', datos({ condicionCorporal: null }))).not.toThrow();
  });

  it('se corrige y rechaza el cambio que no cambia nada', () => {
    const pesaje = Pesaje.registrar(empresa, 'a', datos());
    pesaje.corregir({ fecha: '2026-11-02', pesoKg: '415', metodo: 'cinta', condicionCorporal: null });
    expect(pesaje.instantanea()).toMatchObject({ fecha: '2026-11-02', pesoKg: '415', metodo: 'cinta' });
    expect(() =>
      pesaje.corregir({ fecha: '2026-11-02', pesoKg: '415.00', metodo: 'cinta', condicionCorporal: null }),
    ).toThrow(CambioSinEfecto);
  });

  it('reconoce un reintento por lo que dice, no por cómo se escribe', () => {
    const pesaje = Pesaje.registrar(empresa, 'a', datos());
    expect(pesaje.coincideCon({ ...datos({ pesoKg: '412.5' }), animalId: 'a' })).toBe(true);
    expect(pesaje.coincideCon({ ...datos({ pesoKg: '413' }), animalId: 'a' })).toBe(false);
    expect(pesaje.coincideCon({ ...datos(), animalId: 'otro' })).toBe(false);
    expect(pesaje.coincideCon({ ...datos({ jornadaId: 'j' }), animalId: 'a' })).toBe(false);
  });
});

describe('PesajeDeLote', () => {
  const lote = { fecha: '2026-11-01', cabezasPesadas: 100, pesoTotalKg: '200', observaciones: null };

  it('se registra con las cabezas pesadas y el peso total', () => {
    const pesaje = PesajeDeLote.registrar(empresa, 'lote-1', { ...lote, observaciones: ' muestra ' }).instantanea();
    expect(pesaje).toMatchObject({ loteId: 'lote-1', cabezasPesadas: 100, observaciones: 'muestra' });
  });

  it.each([0, -1, 1.5])('rechaza %s cabezas pesadas', (cabezasPesadas) => {
    expect(() => PesajeDeLote.registrar(empresa, 'l', { ...lote, cabezasPesadas })).toThrow(PesajeDeLoteInvalido);
  });

  it('rechaza un peso total que no es mayor que cero', () => {
    expect(() => PesajeDeLote.registrar(empresa, 'l', { ...lote, pesoTotalKg: '0' })).toThrow(PesajeDeLoteInvalido);
  });

  it('rechaza observaciones demasiado largas y el cambio sin efecto', () => {
    expect(() => PesajeDeLote.registrar(empresa, 'l', { ...lote, observaciones: 'x'.repeat(301) })).toThrow(
      PesajeDeLoteInvalido,
    );
    const pesaje = PesajeDeLote.registrar(empresa, 'l', lote);
    expect(() => pesaje.corregir({ ...lote, pesoTotalKg: '200.00' })).toThrow(CambioSinEfecto);
    pesaje.corregir({ ...lote, cabezasPesadas: 98 });
    expect(pesaje.instantanea().cabezasPesadas).toBe(98);
  });
});

describe('vida del animal', () => {
  it('rechaza lo anterior al alta y lo posterior a la baja', () => {
    const vida = { fechaDeAlta: '2026-03-01', fechaDeBaja: '2026-09-01' };
    expect(() => exigirDentroDeLaVida('2026-02-28', vida, 'El pesaje')).toThrow(EventoFueraDeLaVida);
    expect(() => exigirDentroDeLaVida('2026-09-02', vida, 'El pesaje')).toThrow(EventoFueraDeLaVida);
    expect(() => exigirDentroDeLaVida('2026-03-01', vida, 'El pesaje')).not.toThrow();
    expect(() => exigirDentroDeLaVida('2030-01-01', { fechaDeAlta: '2026-03-01' }, 'El pesaje')).not.toThrow();
  });
});
