import { describe, expect, it } from 'vitest';
import { datosDeInicio, inicioAbierto, problemasDeInicio } from './edicion-de-inicio';

const abierta = () => ({
  ...inicioAbierto({ id: 'r1', fechaDeInicio: '2026-03-02' }),
  motivo: 'Se escribió mal en el alta',
});

describe('corregir la fecha de ingreso', () => {
  it('pide otra fecha y un motivo', () => {
    expect(problemasDeInicio(abierta()).fechaDeInicio).toBeDefined();
    expect(problemasDeInicio({ ...abierta(), fechaDeInicio: '2026-02-02', motivo: 'mal' }).motivo).toBeDefined();
  });

  it('adelantarla no pide confirmar; atrasarla sí', () => {
    expect(problemasDeInicio({ ...abierta(), fechaDeInicio: '2026-02-02' })).toEqual({});
    const atrasada = { ...abierta(), fechaDeInicio: '2026-03-09' };
    expect(problemasDeInicio(atrasada).confirmaQueQuitaTiempo).toBeDefined();
    expect(problemasDeInicio({ ...atrasada, confirmaQueQuitaTiempo: true })).toEqual({});
  });

  it('no manda una confirmación que sobra', () => {
    const adelantada = { ...abierta(), fechaDeInicio: '2026-02-02', confirmaQueQuitaTiempo: true };
    expect(datosDeInicio(adelantada).confirmaQueQuitaTiempo).toBe(false);
  });
});
