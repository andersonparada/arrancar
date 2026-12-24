/** CT-ORI-n: varios cambios de concepto de un movimiento se contabilizan en el orden en que se hicieron. */
import { describe, expect, it } from 'vitest';
import {
  cuentas,
  de,
  e,
  enlazarConcepto,
  reclasificada,
  registrada,
  usarEscenarioDeReclasificacion,
} from '../../../pruebas/escenario-de-reclasificacion.soporte.js';
import { saldoDe, saldosDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

usarEscenarioDeReclasificacion();

const EN_ESPERA = { estado: 'con_error', errorCodigo: 'reclasificacion_anterior_por_contabilizar' };

/** El movimiento pasa de `x` a `w`, que no tiene enlace (queda con error), y después a `destino`. */
async function conElPrimeroSinEnlace(fecha: string, destino: string) {
  await e.avisar(registrada());
  const primero = reclasificada(fecha, de('x', 'w'));
  const segundo = reclasificada(fecha, de('w', destino));
  await e.avisar(primero);
  await e.avisar(segundo);
  return { primero, segundo };
}

describe('un cambio posterior espera al anterior sin contabilizar', () => {
  it('pasar a un tercer concepto: no asienta nada y, al reprocesar, solo queda el último', async () => {
    enlazarConcepto('z', cuentas.c2);
    const { primero, segundo } = await conElPrimeroSinEnlace('2026-04-02', 'z');
    expect(e.hechos.de(primero.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
    expect(e.hechos.de(segundo.id)).toMatchObject(EN_ESPERA);
    expect(e.partidasAutomaticas()).toHaveLength(1);

    enlazarConcepto('w', cuentas.d);
    await e.reprocesar();

    expect([saldoDe(e, cuentas.c1), saldoDe(e, cuentas.d), saldoDe(e, cuentas.c2)]).toEqual([0, 0, 100_000]);
  });

  it('sigue esperando si se reprocesa sin haber corregido el anterior', async () => {
    enlazarConcepto('z', cuentas.c2);
    const { segundo } = await conElPrimeroSinEnlace('2026-04-02', 'z');

    await e.reprocesar();

    expect(e.hechos.de(segundo.id)).toMatchObject(EN_ESPERA);
    expect(e.partidasAutomaticas()).toHaveLength(1);
  });

  it('devolverlo al concepto original deja todo en su cuenta', async () => {
    const { segundo } = await conElPrimeroSinEnlace('2026-04-02', 'x');
    expect(e.hechos.de(segundo.id)).toMatchObject(EN_ESPERA);

    enlazarConcepto('w', cuentas.d);
    await e.reprocesar();

    expect([saldoDe(e, cuentas.c1), saldoDe(e, cuentas.d)]).toEqual([100_000, 0]);
  });

  it('en otro ejercicio, con el concepto intermedio de balance, no queda nada en él ni en ajustes', async () => {
    enlazarConcepto('z', cuentas.c2);
    const { segundo } = await conElPrimeroSinEnlace('2027-02-01', 'z');
    expect(e.hechos.de(segundo.id)).toMatchObject(EN_ESPERA);

    enlazarConcepto('w', cuentas.b1);
    await e.reprocesar();

    expect(saldosDe(e, 2027)).toEqual({});
  });

  it('en otro ejercicio, sin el enlace de ajustes, el regreso también espera y todo queda en cero', async () => {
    enlazarConcepto('w', cuentas.b1);
    e.enlaces.quitar('ajustes_de_ejercicios_anteriores');
    const { segundo } = await conElPrimeroSinEnlace('2027-02-01', 'x');
    expect(e.hechos.de(segundo.id)).toMatchObject(EN_ESPERA);

    e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', cuentas.ajustes);
    await e.reprocesar();

    expect(saldosDe(e, 2027)).toEqual({});
  });

  it('uno anterior que aún no tiene hecho también se contabiliza primero', async () => {
    enlazarConcepto('z', cuentas.c2);
    await e.avisar(registrada());
    e.pendientesDelRegistro(reclasificada('2026-04-02'));
    const segundo = reclasificada('2026-04-03', de('y', 'z'));

    await e.avisar(segundo);
    expect(e.hechos.de(segundo.id)).toMatchObject(EN_ESPERA);
    await e.reprocesar();

    expect([saldoDe(e, cuentas.c1), saldoDe(e, cuentas.d), saldoDe(e, cuentas.c2)]).toEqual([0, 0, 100_000]);
  });
});
