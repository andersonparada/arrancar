import { describe, expect, it } from 'vitest';
import {
  aplicarCambios,
  armarCambio,
  cambiosEntre,
  conFuncion,
  datosVacios,
  descripcionDe,
  funcionesOfrecidas,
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

  it('sin Bancos no se ofrece la caja apagada, pero una ya encendida se sigue viendo para apagarla', () => {
    const sin = { bancos: false, inventarios: true };
    expect(funcionesOfrecidas({ ...todas, caja: false }, sin)).not.toContain('caja');
    expect(funcionesOfrecidas(todas, sin)).toContain('caja');
    expect(funcionesOfrecidas({ ...todas, caja: false }, { ...sin, bancos: true })).toContain('caja');
  });

  it('sin Inventarios no se ofrece el control de existencias, aunque esté encendido de fábrica', () => {
    const sin = { bancos: true, inventarios: false };
    expect(funcionesOfrecidas(todas, sin)).toEqual(['caja', 'cartera', 'credito']);
    expect(funcionesOfrecidas(todas, { ...sin, inventarios: true })).toContain('controlDeExistencias');
  });

  it('el crédito necesita la cartera y lo dice', () => {
    const sinCartera = { ...todas, cartera: false, credito: false };
    expect(noSePuedeEncender('credito', sinCartera)).toBe(true);
    expect(descripcionDe('credito', sinCartera)).toContain('cartera');
    expect(noSePuedeEncender('cartera', sinCartera)).toBe(false);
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
