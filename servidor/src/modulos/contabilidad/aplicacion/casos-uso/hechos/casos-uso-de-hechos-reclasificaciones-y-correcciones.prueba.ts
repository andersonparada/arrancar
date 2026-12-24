/** CT-ORI-n: los cambios de concepto de una nota junto con las correcciones de la misma nota. */
import { describe, expect, it } from 'vitest';
import {
  concepto,
  cuentas,
  de,
  e,
  enlazarConcepto,
  reclasificada,
  registrada,
  usarEscenarioDeReclasificacion,
} from '../../../pruebas/escenario-de-reclasificacion.soporte.js';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

usarEscenarioDeReclasificacion();

const EN_ESPERA = { estado: 'con_error', errorCodigo: 'reclasificacion_anterior_por_contabilizar' };

/** La nota pasa de estar como `antes` a como `despues` (concepto y monto). */
const corregida = (antes: [string, number?], despues: [string, number?], cambios = {}) => {
  const nota = ([id, monto]: [string, number?]) => registrada('2026-03-10', [concepto(id, monto)]).datos;
  return eventoRegistrado('bancos.movimiento_corregido', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', antes: nota(antes) },
    despues: { ...nota(despues), ...cambios },
  });
};

/** `w` no tiene enlace: el paso de `x` a `w` queda con error. */
async function conElCambioSinEnlace() {
  enlazarConcepto('z', cuentas.c2);
  await e.avisar(registrada());
  const cambio = reclasificada('2026-04-02', de('x', 'w'));
  await e.avisar(cambio);
  expect(e.hechos.de(cambio.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
  return cambio;
}

const saldos = (...ids: string[]) => ids.map((id) => saldoDe(e, id));

describe.each([
  ['de resultados', 'd'],
  ['de balance', 'b1'],
] as const)('una corrección posterior deja sin valor el cambio viejo (concepto %s)', (_, clave) => {
  it.each([100_000, 80_000])('al reprocesar solo queda la corrección de %i', async (monto) => {
    const cambio = await conElCambioSinEnlace();
    await e.avisar(corregida(['w'], ['z', monto]));

    enlazarConcepto('w', cuentas[clave]);
    await e.reprocesar();

    expect(e.hechos.de(cambio.id)).toMatchObject({ estado: 'sin_partida' });
    expect(saldos(cuentas.c1, cuentas[clave], cuentas.c2)).toEqual([0, 0, monto]);
  });

  it('tampoco asienta el que esperaba detrás', async () => {
    const primero = await conElCambioSinEnlace();
    const segundo = reclasificada('2026-04-03', de('w', 'z'));
    await e.avisar(segundo);
    expect(e.hechos.de(segundo.id)).toMatchObject(EN_ESPERA);
    await e.avisar(corregida(['z'], ['z', 80_000]));

    enlazarConcepto('w', cuentas[clave]);
    await e.reprocesar();

    expect([primero, segundo].map(({ id }) => e.hechos.de(id)?.estado)).toEqual(['sin_partida', 'sin_partida']);
    expect(saldos(cuentas.c1, cuentas[clave], cuentas.c2)).toEqual([0, 0, 80_000]);
  });

  it('y un cambio posterior a la corrección no lo espera', async () => {
    enlazarConcepto('v', cuentas.b2);
    await conElCambioSinEnlace();
    await e.avisar(corregida(['w'], ['z']));
    const ultimo = reclasificada('2026-04-04', de('z', 'v'));

    await e.avisar(ultimo);
    expect(e.hechos.de(ultimo.id)).toMatchObject({ estado: 'contabilizado' });
    enlazarConcepto('w', cuentas[clave]);
    await e.reprocesar();

    expect(saldos(cuentas.c1, cuentas[clave], cuentas.c2, cuentas.b2)).toEqual([0, 0, 0, 100_000]);
  });
});

describe('un cambio de concepto espera a la corrección anterior sin contabilizar', () => {
  it.each([
    ['en el mismo año', { fecha: '2026-04-02', intermedio: 'd', final: 'c2' }],
    ['en otro año', { fecha: '2027-02-01', intermedio: 'b1', final: 'b2' }],
  ] as const)('%s solo queda el último concepto', async (_, { fecha, intermedio, final }) => {
    enlazarConcepto('z', cuentas[final]);
    await e.avisar(registrada());
    const correccion = corregida(['x'], ['w']);
    const cambio = reclasificada(fecha, de('w', 'z'));
    await e.avisar(correccion);
    await e.avisar(cambio);
    expect(e.hechos.de(correccion.id)).toMatchObject({ errorCodigo: 'falta_enlace' });
    expect(e.hechos.de(cambio.id)).toMatchObject(EN_ESPERA);

    enlazarConcepto('w', cuentas[intermedio]);
    await e.reprocesar();

    expect(saldos(cuentas.c1, cuentas[intermedio], cuentas[final])).toEqual([0, 0, 100_000]);
  });

  it('no espera a una corrección que no cambia nada contable', async () => {
    enlazarConcepto('z', cuentas.c2);
    await e.avisar(registrada());
    e.pendientesDelRegistro(corregida(['x'], ['x'], { numero: 9 }));
    const cambio = reclasificada('2026-04-02', de('x', 'z'));

    await e.avisar(cambio);

    expect(e.hechos.de(cambio.id)).toMatchObject({ estado: 'contabilizado' });
  });
});
