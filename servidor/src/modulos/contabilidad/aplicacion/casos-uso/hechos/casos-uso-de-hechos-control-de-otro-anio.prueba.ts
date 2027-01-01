/**
 * CT-ORI-l en un bien de control: registrar un costo manual de un año anterior es el espejo de anularlo. La anulación ya
 * iba a ajustes (CT-ORI-g).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  anulacion,
  armarEscenarioDeCostosManuales,
  registro,
  type EscenarioDeCostosManuales,
} from '../../../pruebas/escenario-de-costos-manuales.soporte.js';

let e: EscenarioDeCostosManuales;
beforeEach(async () => {
  e = await armarEscenarioDeCostosManuales();
});

const debe = (cuentaId: string) => [cuentaId, 100_000, 0];
const haber = (cuentaId: string) => [cuentaId, 0, 100_000];

const AVISO = 'costo_de_activo_de_ejercicio_anterior';
const CONTROL = { tipoDeRegistro: 'bien_de_control' as const };
const EN_2026 = { ...CONTROL, fecha: '2026-11-10' };
const EN_2027 = { ...CONTROL, fecha: '2027-03-25' };

async function registrarAnularYRegistrar(concepto: string, contrapartida = 'planilla_de_obra') {
  const costo = { concepto, contrapartida };
  await e.avisar(registro(EN_2026, costo), anulacion(EN_2027, costo));
  const otra = registro(EN_2027, { ...costo, clave: 'costo-2' });
  await e.avisar(otra);
  return otra;
}

describe('registrar en 2027 un costo de 2026 de un bien de control', () => {
  it('con el concepto en una cuenta de balance, esa cuenta contra ajustes', async () => {
    const otra = await registrarAnularYRegistrar('concepto-balance');

    expect(e.ultima()).toEqual([debe(e.c.conceptoDeBalance), haber(e.c.ajustes)]);
    expect([e.utilidad(2027), e.ajustes(), e.saldo(e.c.conceptoDeBalance)]).toEqual([0, 0, 100_000]);
    expect(e.hechos.avisos.get(otra.id)).toBe(AVISO);
  });

  it.each(['planilla_de_obra', 'donacion_recibida'])(
    'con las dos cuentas de resultados (%s), ajustes contra ajustes',
    async (contrapartida) => {
      const alta = registro(EN_2027, { contrapartida });

      await e.avisar(alta);

      expect(e.ultima()).toEqual([debe(e.c.ajustes), haber(e.c.ajustes)]);
      expect([e.saldo(e.cuentas.gasto, 2027), e.saldo(e.c.sueldos, 2027), e.ajustes()]).toEqual([0, 0, 0]);
      expect(e.saldo(e.cuentas.recuperacion, 2027)).toBe(0);
      expect(e.hechos.avisos.get(alta.id)).toBe(AVISO);
    },
  );

  it('anulado y registrado otra vez no toca el resultado de 2027', async () => {
    await registrarAnularYRegistrar('concepto-1');

    expect(e.ultima()).toEqual([debe(e.c.ajustes), haber(e.c.ajustes)]);
    expect([e.utilidad(2027), e.ajustes()]).toEqual([0, 0]);
  });

  it('con la contrapartida de balance, el gasto y la deuda como siempre (límite)', async () => {
    await e.avisar(registro(EN_2027, { contrapartida: 'compra_sin_factura' }));

    expect(e.ultima()).toEqual([debe(e.cuentas.gasto), haber(e.c.deuda)]);
    expect(e.hechos.avisos.size).toBe(0);
  });

  it('con la versión 2 queda como antes', async () => {
    await e.avisar(registro({ ...EN_2027, version: 2 }));

    expect(e.ultima()).toEqual([debe(e.cuentas.gasto), haber(e.c.sueldos)]);
  });
});

describe('un bien de control anterior al inicio contable, anulado después', () => {
  const DE_2025 = { fechaDelCosto: '2025-11-10' };

  beforeEach(async () => {
    await e.iniciarEl('2026-03-01');
  });

  it('manda la fecha del costo aunque se registrara el año del inicio', async () => {
    await e.avisar(registro({ ...CONTROL, fecha: '2026-02-10' }, DE_2025));
    const baja = anulacion({ ...CONTROL, fecha: '2026-03-25' }, DE_2025);

    await e.avisar(baja);

    expect(e.ultima()).toEqual([debe(e.c.ajustes), haber(e.cuentas.transitoria)]);
    expect(e.hechos.avisos.get(baja.id)).toBe(AVISO);
  });

  it('con el registro de la versión 2 manda el día en que se registró', async () => {
    await e.avisar(registro({ ...CONTROL, fecha: '2026-02-10', version: 2 }, DE_2025));

    await e.avisar(anulacion({ ...CONTROL, fecha: '2026-03-25' }, DE_2025));

    expect(e.ultima()).toEqual([debe(e.c.sueldos), haber(e.cuentas.transitoria)]);
  });
});

describe('al anular un bien de control, el aviso sale solo si la vuelta toca ajustes (CT-ORI-v)', () => {
  const avisoAlAnular = async (envios: { alta: typeof EN_2026; baja: typeof EN_2026 }, costo: object) => {
    const baja = anulacion(envios.baja, costo);
    await e.avisar(registro(envios.alta, costo), baja);
    return e.hechos.avisos.get(baja.id);
  };

  it.each([
    { caso: 'concepto de balance y sueldos', concepto: 'concepto-balance', contrapartida: 'planilla_de_obra' },
    { caso: 'concepto de resultados y sueldos', concepto: 'concepto-1', contrapartida: 'planilla_de_obra' },
  ])('de 2026 anulado en 2027, $caso: avisa', async ({ concepto, contrapartida }) => {
    expect(await avisoAlAnular({ alta: EN_2026, baja: EN_2027 }, { concepto, contrapartida })).toBe(AVISO);
  });

  it.each(['concepto-1', 'concepto-balance'])('de 2026 anulado en 2027, con deuda y %s no avisa', async (concepto) => {
    const costo = { concepto, contrapartida: 'compra_sin_factura' };

    expect(await avisoAlAnular({ alta: EN_2026, baja: EN_2027 }, costo)).toBeUndefined();
  });

  it.each(['2027-04-01', '2028-02-01'])('registrado en 2027 contra ajustes y anulado el %s, avisa', async (fecha) => {
    const envios = { alta: EN_2027, baja: { ...CONTROL, fecha } };

    expect(await avisoAlAnular(envios, { concepto: 'concepto-balance' })).toBe(AVISO);
    expect(e.ultima()).toEqual([haber(e.c.conceptoDeBalance), debe(e.c.ajustes)]);
  });

  it('anulado en el mismo año no avisa', async () => {
    const envios = { alta: EN_2026, baja: { ...CONTROL, fecha: '2026-12-01' } };

    expect(await avisoAlAnular(envios, {})).toBeUndefined();
  });
});
