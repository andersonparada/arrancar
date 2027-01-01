/**
 * CT-ORI-v: anular un costo manual de un activo del balance usa la cuenta de la partida que lo registró y no el enlace de
 * hoy. Los casos son los del diseño y el dictamen (`planes-2026-12-28/restos/CT-ORI-V.md`).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Cuenta } from '../../../dominio/cuenta.js';
import type { CuentasEnMemoria } from '../../../pruebas/dobles-de-cuentas.js';
import {
  anulacion,
  armarEscenarioDeCostosManuales,
  mejora,
  registro,
  type EscenarioDeCostosManuales,
} from '../../../pruebas/escenario-de-costos-manuales.soporte.js';

let e: EscenarioDeCostosManuales;
beforeEach(async () => {
  e = await armarEscenarioDeCostosManuales();
});

const debe = (cuentaId: string, monto = 100_000) => [cuentaId, monto, 0];
const haber = (cuentaId: string, monto = 100_000) => [cuentaId, 0, monto];

const AVISO = 'costo_de_activo_de_ejercicio_anterior';
const EN_2026 = { fecha: '2026-11-10' };
const MAS_TARDE = { fecha: '2026-12-01' };
const EN_2027 = { fecha: '2027-03-25' };
const DE_2027 = { fechaDelCosto: '2027-03-28' };
const OBRA = { enConstruccion: true };
const ENERO = { clave: 'costo-2', ...DE_2027, monto: 50_000 };

/** Registra en 2026 (o en `envio`), cambia el enlace de la procedencia y anula. */
async function cambiarYAnular(
  cuando: { fecha: string },
  { llave = 'planilla_de_obra', a = 'porAsignar' as keyof EscenarioDeCostosManuales['c'], envio = EN_2026 } = {},
) {
  await e.avisar(registro(envio, { contrapartida: llave }));
  e.usar(llave, e.c[a]);
  const baja = anulacion(cuando, { contrapartida: llave });
  await e.avisar(baja);
  return baja;
}

describe('el enlace cambió después del registro', () => {
  it('anulado en el mismo año vuelve a la cuenta de la partida, sin aviso', async () => {
    await cambiarYAnular(MAS_TARDE);

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.sueldos)]);
    expect([e.saldo(e.c.sueldos), e.saldo(e.c.porAsignar), e.saldo(e.cuentas.activo)]).toEqual([0, 0, 0]);
    expect(e.hechos.avisos.size).toBe(0);
  });

  it('anulado en otro año, la cuenta original es de resultados: va a ajustes, con aviso', async () => {
    const baja = await cambiarYAnular(EN_2027);

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.ajustes)]);
    expect([e.utilidad(2027), e.saldo(e.c.porAsignar)]).toEqual([0, 0]);
    expect(e.hechos.avisos.get(baja.id)).toBe(AVISO);
  });

  it.each([MAS_TARDE, EN_2027])('de balance a resultados, anulado el $fecha, vuelve a la de balance', async (fecha) => {
    e.usar('planilla_de_obra', e.c.porAsignar);

    await cambiarYAnular(fecha, { a: 'sueldos' });

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.porAsignar)]);
    expect([e.saldo(e.c.porAsignar), e.ajustes(), e.hechos.avisos.size]).toEqual([0, 0, 0]);
  });

  it.each([MAS_TARDE, EN_2027])('una deuda que pasó a otra cuenta, anulada el $fecha, vuelve a ella', async (fecha) => {
    await cambiarYAnular(fecha, { llave: 'compra_sin_factura', a: 'diferido' });

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.deuda)]);
    expect([e.saldo(e.c.deuda), e.saldo(e.c.diferido), e.hechos.avisos.size]).toEqual([0, 0, 0]);
  });

  it('la donación que fue a otros ingresos vuelve allí aunque hoy tenga enlace propio', async () => {
    await e.avisar(registro(EN_2026, { contrapartida: 'donacion_recibida' }));
    e.usar('donacion_recibida', e.c.diferido);

    await e.avisar(anulacion(MAS_TARDE, { contrapartida: 'donacion_recibida' }));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.cuentas.recuperacion)]);
  });

  it('con el enlace quitado se contabiliza igual', async () => {
    await e.avisar(registro(EN_2026));
    e.enlaces.quitar('costos_manuales_de_activos', 'planilla_de_obra');
    const baja = anulacion(MAS_TARDE);

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)?.errorCodigo).toBeFalsy();
    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.sueldos)]);
  });

  it('el enlace quitado y anulado en otro año va a ajustes', async () => {
    await e.avisar(registro(EN_2026));
    e.enlaces.quitar('costos_manuales_de_activos', 'planilla_de_obra');

    await e.avisar(anulacion(EN_2027));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.ajustes)]);
  });
});

describe('la cuenta del activo sigue el enlace de hoy', () => {
  it('si cambió la de su clase', async () => {
    await e.avisar(registro(EN_2026));
    e.enlaces.enlazar('activo_fijo', e.c.porAsignar, 'clase-1');

    await e.avisar(anulacion(MAS_TARDE));

    expect(e.ultima()).toEqual([haber(e.c.porAsignar), debe(e.c.sueldos)]);
  });

  it('y la de la obra ya puesta en uso es la de su clase', async () => {
    await e.avisar(registro({ ...EN_2026, ...OBRA }));

    await e.avisar(anulacion(MAS_TARDE));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.sueldos)]);
  });
});

describe('alta con costos de dos años', () => {
  beforeEach(async () => {
    await e.avisar(registro(EN_2027, { clave: 'costo-1' }, ENERO));
  });

  it('anular el de 2026 va a ajustes y el de 2027, a sus sueldos, con el enlace cambiado', async () => {
    e.usar('planilla_de_obra', e.c.porAsignar);

    await e.avisar(anulacion(EN_2027, ENERO));
    expect(e.ultima()).toEqual([haber(e.cuentas.activo, 50_000), debe(e.c.sueldos, 50_000)]);
    await e.avisar(anulacion(EN_2027, { clave: 'costo-1' }));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.ajustes)]);
    expect([e.utilidad(2027), e.ajustes(), e.saldo(e.c.porAsignar)]).toEqual([0, 0, 0]);
  });

  it('la cuenta de ajustes también es la de la partida', async () => {
    e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', e.c.diferido);

    await e.avisar(anulacion(EN_2027, { clave: 'costo-1' }));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.ajustes)]);
    expect([e.saldo(e.c.ajustes), e.saldo(e.c.diferido)]).toEqual([0, 0]);
  });
});

describe('dos procedencias en la misma alta, una en ajustes', () => {
  const PLANILLA = { clave: 'costo-1' };
  const DONACION = { clave: 'costo-2', contrapartida: 'donacion_recibida', monto: 70_000 };

  beforeEach(async () => {
    e.usar('planilla_de_obra', e.c.porAsignar);
    await e.avisar(registro(EN_2027, PLANILLA, DONACION));
  });

  it('anular la de balance vuelve a ella y no avisa', async () => {
    const baja = anulacion(EN_2027, PLANILLA);

    await e.avisar(baja);

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.porAsignar)]);
    expect(e.hechos.avisos.has(baja.id)).toBe(false);
  });

  it('anular la que fue a ajustes vuelve a ajustes aunque su enlace de hoy sea de balance', async () => {
    e.usar('donacion_recibida', e.c.diferido);
    const baja = anulacion(EN_2027, DONACION);

    await e.avisar(baja);

    expect(e.ultima()).toEqual([haber(e.cuentas.activo, 70_000), debe(e.c.ajustes, 70_000)]);
    expect(e.hechos.avisos.get(baja.id)).toBe(AVISO);
  });
});

it('el segundo costo de un alta halla la partida por el primero', async () => {
  await e.avisar(registro(EN_2026, { clave: 'costo-1' }, { clave: 'costo-2', monto: 30_000 }));
  e.usar('planilla_de_obra', e.c.porAsignar);

  await e.avisar(anulacion(MAS_TARDE, { clave: 'costo-2', monto: 30_000 }));

  expect(e.ultima()).toEqual([haber(e.cuentas.activo, 30_000), debe(e.c.sueldos, 30_000)]);
});

it('una mejora anulada vuelve a las cuentas de su partida', async () => {
  const donacion = { clave: 'costo-2', contrapartida: 'donacion_recibida', monto: 70_000 };
  await e.avisar(mejora(EN_2026, { clave: 'costo-1' }, donacion));
  e.usar('planilla_de_obra', e.c.porAsignar);
  e.usar('donacion_recibida', e.c.diferido);
  const salida = { evento: 'activos-fijos.mejora_capitalizada', llave: 'mejoraId' as const, valor: 'mejora-1' };

  await e.avisar(anulacion({ ...MAS_TARDE, salida }, { clave: 'costo-1' }));
  expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.sueldos)]);
  await e.avisar(anulacion({ ...MAS_TARDE, salida }, donacion));

  expect(e.ultima()).toEqual([haber(e.cuentas.activo, 70_000), debe(e.cuentas.recuperacion, 70_000)]);
});

describe('sin partida del registro, o con versiones anteriores', () => {
  it('anterior al inicio usa el enlace de hoy', async () => {
    await e.iniciarEl('2026-12-01');
    await cambiarYAnular({ fecha: '2026-12-05' });

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.porAsignar)]);
  });

  it('el registro de la versión 2 anulado con la 3 usa su cuenta original', async () => {
    await e.avisar(registro({ ...EN_2026, version: 2 }));
    e.usar('planilla_de_obra', e.c.porAsignar);

    await e.avisar(anulacion(MAS_TARDE));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.sueldos)]);
  });

  it('la anulación de la versión 2 sigue el enlace de hoy', async () => {
    await e.avisar(registro({ ...EN_2026, version: 2 }));
    e.usar('planilla_de_obra', e.c.porAsignar);

    await e.avisar(anulacion({ ...MAS_TARDE, version: 2 }));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.porAsignar)]);
  });
});

describe('la cuenta original está inactiva', () => {
  const inactivarSueldos = async () => {
    const { cuentas } = e.dependencias.cuentas as unknown as { cuentas: CuentasEnMemoria };
    const sueldos = (await cuentas.buscar(Identificador.desde(e.c.sueldos)))!;
    await cuentas.guardar(Cuenta.reconstruir({ ...sueldos.instantanea(), activo: false }));
  };

  it.each([
    [MAS_TARDE, 'cuenta_inactiva'],
    [EN_2027, undefined],
  ])('anulado el %o', async (cuando, error) => {
    await e.avisar(registro(EN_2026));
    e.usar('planilla_de_obra', e.c.porAsignar);
    await inactivarSueldos();
    const baja = anulacion(cuando);

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)?.errorCodigo ?? undefined).toBe(error);
  });
});
