import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { TurnoInvalido, TurnoNoAbierto, TurnoNoEstaCerrado } from './errores-de-turnos.js';
import { Turno, type DatosParaAbrirTurno } from './turno.js';

const abrir = (fondoInicial: string, cambios: Partial<DatosParaAbrirTurno> = {}) =>
  Turno.abrir({
    empresaId: Identificador.nuevo<'Empresa'>(),
    cajaId: 'caja',
    responsableId: 'responsable',
    fondoInicial,
    numero: 1,
    anioDeNumero: 2026,
    fechaDeOperacion: '2026-11-20',
    ...cambios,
  });

describe('Turno', () => {
  it('se abre con el fondo en centavos enteros', () => {
    const turno = abrir('150.55');

    expect(turno.instantanea()).toMatchObject({ fondoInicialEnCentavos: 15055, estado: 'abierto', numero: 1 });
  });

  it('acepta cero y montos con uno o ningún decimal', () => {
    expect(abrir('0').instantanea().fondoInicialEnCentavos).toBe(0);
    expect(abrir('10.5').instantanea().fondoInicialEnCentavos).toBe(1050);
    expect(abrir('7').instantanea().fondoInicialEnCentavos).toBe(700);
  });

  it('rechaza fondos negativos, con letras o con tres decimales', () => {
    for (const fondo of ['-1', 'abc', '1.234', '', '1,5']) {
      expect(() => abrir(fondo), fondo).toThrow(TurnoInvalido);
    }
  });

  it('rechaza un fondo que no cabe en numeric(14,2)', () => {
    expect(() => abrir('1000000000000.00')).toThrow(TurnoInvalido);
    expect(abrir('999999999999.99').instantanea().fondoInicialEnCentavos).toBe(99_999_999_999_999);
  });

  it('se cierra y se reabre, y solo recibe cosas mientras está abierto', () => {
    const turno = abrir('100');
    expect(() => turno.exigirAbierto()).not.toThrow();
    expect(() => turno.reabrir()).toThrow(TurnoNoEstaCerrado);

    turno.cerrar();

    expect(turno.instantanea().estado).toBe('cerrado');
    expect(() => turno.exigirAbierto()).toThrow(TurnoNoAbierto);
    expect(() => turno.cerrar()).toThrow(TurnoNoAbierto);
    turno.reabrir();
    expect(turno.instantanea().estado).toBe('abierto');
  });
});
