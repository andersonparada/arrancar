import { describe, expect, it } from 'vitest';
import { cuadrarConElMayor, type SaldoDeAuxiliarEnlazado } from './cuadratura.js';

const saldo = (cambios: Partial<SaldoDeAuxiliarEnlazado>): SaldoDeAuxiliarEnlazado => ({
  modulo: 'Cuentas por pagar',
  rol: 'proveedores',
  llave: null,
  montoCentavos: -112000,
  cuentaId: 'cuenta-proveedores',
  ...cambios,
});

describe('cuadrarConElMayor', () => {
  it('si el mayor dice lo mismo que los auxiliares no hay diferencias', () => {
    const resultado = cuadrarConElMayor([saldo({})], new Map([['cuenta-proveedores', -112000]]));
    expect(resultado).toMatchObject({ diferencias: [], sinEnlace: [] });
    expect(resultado.comparadas).toMatchObject([
      { cuentaId: 'cuenta-proveedores', auxiliaresCentavos: -112000, mayorCentavos: -112000, diferenciaCentavos: 0 },
    ]);
  });

  it('la diferencia es mayor menos auxiliares, y dice qué módulos y roles informaron', () => {
    const resultado = cuadrarConElMayor([saldo({})], new Map([['cuenta-proveedores', -100000]]));

    expect(resultado.diferencias).toEqual([
      {
        cuentaId: 'cuenta-proveedores',
        auxiliaresCentavos: -112000,
        mayorCentavos: -100000,
        diferenciaCentavos: 12000,
        conciliatoriasCentavos: 0,
        sinExplicarCentavos: 12000,
        documentos: [],
        modulos: ['Cuentas por pagar'],
        roles: ['proveedores'],
      },
    ]);
  });

  it('varias llaves enlazadas a la misma cuenta se suman antes de comparar', () => {
    const saldos = [saldo({ llave: 'a', montoCentavos: -50000 }), saldo({ llave: 'b', montoCentavos: -62000 })];
    expect(cuadrarConElMayor(saldos, new Map([['cuenta-proveedores', -112000]])).diferencias).toEqual([]);
  });

  it('una cuenta sin movimientos en el mayor se compara contra cero', () => {
    const resultado = cuadrarConElMayor([saldo({})], new Map());
    expect(resultado.diferencias[0]).toMatchObject({ mayorCentavos: 0, diferenciaCentavos: 112000 });
  });

  it('un rol sin cuenta enlazada se reporta aparte y suma lo que dijo cada llave', () => {
    const saldos = [
      saldo({ cuentaId: null, llave: 'a', montoCentavos: -500 }),
      saldo({ cuentaId: null, llave: 'a', montoCentavos: -700 }),
      saldo({ cuentaId: null, llave: 'b', montoCentavos: 0 }),
    ];

    const resultado = cuadrarConElMayor(saldos, new Map());

    expect(resultado.diferencias).toEqual([]);
    expect(resultado.sinEnlace).toEqual([
      { modulo: 'Cuentas por pagar', rol: 'proveedores', llave: 'a', montoCentavos: -1200 },
    ]);
  });
});
