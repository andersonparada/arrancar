import { describe, expect, it } from 'vitest';
import {
  aplicarCambios,
  armarCambio,
  cambiosEntre,
  conFuncion,
  datosVacios,
  descripcionDe,
  hayCambios,
  mismasFunciones,
  noSePuedeEncender,
  pedidoPorElError,
  resumenDeCambios,
} from './edicion-de-funciones';

const todas = { caja: true, credito: true, cartera: true, controlDeExistencias: true };

describe('edición de funciones', () => {
  it('apagar la cartera apaga también el crédito', () => {
    expect(conFuncion(todas, 'cartera', false)).toEqual({ ...todas, cartera: false, credito: false });
  });

  it('la caja no se enciende sin Bancos, pero una ya encendida sí se apaga', () => {
    const apagada = { ...todas, caja: false };
    expect(noSePuedeEncender('caja', apagada, false)).toBe(true);
    expect(descripcionDe('caja', apagada, false)).toContain('módulo Bancos');
    expect(noSePuedeEncender('caja', apagada, true)).toBe(false);
    expect(noSePuedeEncender('caja', todas, false)).toBe(false);
    expect(noSePuedeEncender('cartera', apagada, false)).toBe(false);
  });

  it('apagar otra función no toca el resto', () => {
    expect(conFuncion(todas, 'caja', false)).toEqual({ ...todas, caja: false });
  });

  it('separa lo que se enciende de lo que se apaga', () => {
    const antes = { ...todas, credito: false };
    const despues = { ...todas, caja: false, controlDeExistencias: false };
    expect(cambiosEntre(antes, despues)).toEqual({
      enciende: ['credito'],
      apaga: ['caja', 'controlDeExistencias'],
    });
    expect(hayCambios(cambiosEntre(todas, todas))).toBe(false);
  });

  it('el resumen nombra cada cambio y avisa qué pasa al apagar', () => {
    const lineas = resumenDeCambios({ enciende: ['caja'], apaga: ['cartera'] });
    expect(lineas[0]).toBe('Se enciende: Caja con turnos.');
    expect(lineas[1]).toContain('Se apaga: Cartera de clientes.');
  });

  it('antes de apagar la caja dice que los pedidos con turno pedirán encenderla otra vez', () => {
    const [linea] = resumenDeCambios({ enciende: [], apaga: ['caja'] });
    expect(linea).toContain('tendrá que encenderla otra vez para cobrarlos');
  });

  it('el conteo y la segunda persona solo viajan si se pidieron y se escribieron', () => {
    const datos = { ...datosVacios(), motivo: ' Cierre ', conteo: '10.50', usuario: 'ana', contrasena: 'x' };
    expect(armarCambio(todas, datos)).toEqual({ ...todas, motivo: 'Cierre' });
    const pedidos = { ...datos, pideConteo: true, pideSegundaPersona: true };
    expect(armarCambio(todas, pedidos)).toEqual({
      ...todas,
      motivo: 'Cierre',
      conteo: { valor: '10.50' },
      segundaPersona: { usuario: 'ana', contrasena: 'x' },
    });
  });

  it('el error del servidor dice qué más pedir', () => {
    expect(pedidoPorElError('existencias_sin_conteo')).toEqual({ pideConteo: true });
    expect(pedidoPorElError('autorizacion_requerida')).toEqual({ pideSegundaPersona: true });
    expect(pedidoPorElError('otro')).toEqual({});
  });
});

describe('cambios a la vez de dos personas', () => {
  it('detecta que el servidor ya no es lo que se mostró', () => {
    expect(mismasFunciones(todas, { ...todas })).toBe(true);
    expect(mismasFunciones(todas, { ...todas, caja: false })).toBe(false);
  });

  it('aplica solo lo elegido sobre el estado vigente y no reenciende lo que otro apagó', () => {
    const vigentes = { ...todas, caja: false };
    expect(aplicarCambios(vigentes, { enciende: [], apaga: ['cartera'] })).toEqual({
      ...vigentes,
      cartera: false,
      credito: false,
    });
    expect(aplicarCambios(vigentes, { enciende: [], apaga: ['controlDeExistencias'] }).caja).toBe(false);
  });
});
