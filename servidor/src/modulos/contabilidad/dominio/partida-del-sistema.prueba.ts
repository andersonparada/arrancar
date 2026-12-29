import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { PartidaCalculada } from './cierre/partida-calculada.js';
import { Cuenta, type PropiedadesDeCuenta } from './cuenta.js';
import { MAXIMO_DE_LINEAS } from './linea-de-partida.js';
import { partidaDelSistema } from './partida-del-sistema.js';

const empresaId = crypto.randomUUID();

const cuenta = (codigo: string, cambios: Partial<PropiedadesDeCuenta> = {}): Cuenta =>
  Cuenta.reconstruir({
    id: Identificador.nuevo(),
    empresaId: Identificador.desde(empresaId),
    codigo,
    nombre: codigo,
    tipo: 'resultados',
    rubro: 'gastos_de_administracion',
    esDeDetalle: true,
    activo: true,
    esDeControl: false,
    pideTercero: false,
    ...cambios,
  } as PropiedadesDeCuenta);

const RESULTADO = cuenta('3.2', { tipo: 'balance', rubro: 'resultado_del_ejercicio' });

/** Un cierre de `gastos` cuentas contra «Resultado del ejercicio». */
function armar(gastos: Cuenta[], tipo: PartidaCalculada['tipo'] = 'cierre') {
  const lineas = [
    ...gastos.map(({ id }) => ({ cuentaId: id.valor, debe: 0, haber: 100 })),
    { cuentaId: RESULTADO.id.valor, debe: 100 * gastos.length, haber: 0 },
  ];
  const cuentas = new Map([...gastos, RESULTADO].map((c) => [c.id.valor, c]));
  const fecha = tipo === 'cierre' ? '2027-12-31' : '2028-01-01';
  return partidaDelSistema({ empresaId, cuentas, calculada: { tipo, fecha, glosa: 'Cierre', lineas } });
}

describe('la partida que calcula el sistema', () => {
  it('nace en borrador en el período 13, sin tope de líneas, con cuentas inactivas o que piden tercero', () => {
    const muchas = Array.from({ length: MAXIMO_DE_LINEAS + 50 }, (_, i) => cuenta(`5.${i}`));
    const inactiva = cuenta('6.1', { activo: false });
    const conTercero = cuenta('6.2', { pideTercero: true, pideCentroDeCosto: true });

    const partida = armar([...muchas, inactiva, conTercero]).instantanea();

    expect(partida).toMatchObject({ tipo: 'cierre', estado: 'borrador', ejercicio: 2027, mes: 13 });
    expect(partida.lineas).toHaveLength(MAXIMO_DE_LINEAS + 53);
    expect(partida.total).toBe(100 * (MAXIMO_DE_LINEAS + 52));
    expect(partida.esConciliatoria).toBe(false);
  });

  it('con una cuenta de control queda como conciliatoria, sin pedir permiso', () => {
    expect(armar([cuenta('5.1', { esDeControl: true })]).instantanea().esConciliatoria).toBe(true);
  });

  it.each([
    ['de mayor', cuenta('5.1', { esDeDetalle: false }), 'cuenta_no_es_de_detalle'],
    ['de otra empresa', cuenta('5.1', { empresaId: Identificador.nuevo() }), 'partida_invalida'],
    [
      'de balance que no es la contrapartida',
      cuenta('1.1', { tipo: 'balance', rubro: 'efectivo' }),
      'partida_invalida',
    ],
  ])('no admite una cuenta %s', (_caso, ajena, codigo) => {
    expect(() => armar([ajena])).toThrow(expect.objectContaining({ codigo }));
  });

  it('el traslado solo mueve cuentas de patrimonio', () => {
    const capital = cuenta('3.1', { tipo: 'balance', rubro: 'capital' });

    expect(armar([capital], 'traslado').instantanea()).toMatchObject({ tipo: 'traslado', ejercicio: 2028, mes: 1 });
    expect(() => armar([cuenta('5.1')], 'traslado')).toThrow(/no va en la partida de traslado/);
  });
});
