/**
 * CT-ORI-l: la mejora con varias procedencias, el mes cerrado, lo anterior al inicio, las contrapartidas de balance, las
 * versiones anteriores de los eventos y lo que se reprocesa.
 */
import { beforeEach, describe, expect, it } from 'vitest';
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
const EN_2027 = { fecha: '2027-03-25' };
const DE_LA_MEJORA = {
  salida: { evento: 'activos-fijos.mejora_capitalizada', llave: 'mejoraId' as const, valor: 'mejora-1' },
};

const COSTOS_DE_LA_MEJORA = [
  { clave: 'compra', contrapartida: null, monto: 500_000 },
  { clave: 'planilla', monto: 100_000 },
  { clave: 'sin-factura', contrapartida: 'compra_sin_factura', monto: 40_000 },
  { clave: 'donacion', contrapartida: 'donacion_recibida', monto: 60_000 },
];
const MEJORA = { fecha: '2026-12-15' };

describe('una mejora con varias procedencias', () => {
  it('se registra como siempre en su año', async () => {
    await e.avisar(mejora(MEJORA, ...COSTOS_DE_LA_MEJORA));

    expect(e.ultima()).toEqual([
      debe(e.cuentas.activo, 700_000),
      haber(e.cuentas.puente, 500_000),
      haber(e.c.sueldos, 100_000),
      haber(e.c.deuda, 40_000),
      haber(e.cuentas.recuperacion, 60_000),
    ]);
  });

  it('anulada en enero siguiente, lo de resultados va a ajustes y avisa solo en eso', async () => {
    await e.avisar(mejora(MEJORA, ...COSTOS_DE_LA_MEJORA));
    const envio = { fecha: '2027-01-20', ...DE_LA_MEJORA };
    const bajas = COSTOS_DE_LA_MEJORA.map((costo) => anulacion(envio, costo));

    await e.avisar(...bajas);

    expect([e.utilidad(2027), e.ajustes(), e.saldo(e.cuentas.activo)]).toEqual([0, 160_000, 0]);
    expect(bajas.map(({ id }) => e.hechos.avisos.get(id))).toEqual([undefined, AVISO, undefined, AVISO]);
  });

  it('con costos de dos años y la misma procedencia lleva una línea por año', async () => {
    const dosAnios = [{ clave: 'a' }, { clave: 'b', fechaDelCosto: '2027-01-05', monto: 50_000 }];

    await e.avisar(registro(EN_2027, ...dosAnios));

    expect(e.ultima()).toEqual([
      debe(e.cuentas.activo, 150_000),
      haber(e.c.ajustes, 100_000),
      haber(e.c.sueldos, 50_000),
    ]);
  });
});

describe('el ejercicio lo decide el día en que cae la partida', () => {
  it('con diciembre cerrado, la mejora cae en enero y abona ajustes', async () => {
    e.cerrarEl(2026, [12]);
    const alta = mejora(MEJORA, { fechaDelCosto: '2026-12-15' });

    await e.avisar(alta);

    expect(e.partidasAutomaticas()[0]!.fecha).toBe('2027-01-01');
    expect(e.ultima()).toEqual([debe(e.cuentas.activo), haber(e.c.ajustes)]);
    expect(e.hechos.avisos.get(alta.id)).toBe(AVISO);
  });

  it('con diciembre abierto queda en 2026 contra los sueldos', async () => {
    await e.avisar(mejora(MEJORA, { fechaDelCosto: '2026-12-15' }));

    expect(e.ultima()).toEqual([debe(e.cuentas.activo), haber(e.c.sueldos)]);
    expect(e.hechos.avisos.size).toBe(0);
  });
});

describe('anterior al inicio contable y anulado después', () => {
  it('de un año anterior carga ajustes y no la transitoria', async () => {
    const alta = registro({ fecha: '2025-11-10' }, { fechaDelCosto: '2025-11-10' });
    await e.avisar(alta);
    expect(e.hechos.de(alta.id)!.estado).toBe('anterior_al_inicio');

    await e.avisar(anulacion({ fecha: '2026-03-25' }, { fechaDelCosto: '2025-11-10' }));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.ajustes)]);
    expect(e.saldo(e.cuentas.transitoria)).toBe(0);
  });

  it('del mismo año usa la cuenta de la procedencia', async () => {
    await e.iniciarEl('2026-03-01');
    const costo = { fechaDelCosto: '2026-02-10' };
    await e.avisar(registro({ fecha: '2026-02-10' }, costo));

    await e.avisar(anulacion({ fecha: '2026-03-25' }, costo));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.sueldos)]);
  });
});

describe('con la contrapartida de balance no cambia nada', () => {
  it.each([
    ['compra_sin_factura', 'deuda'],
    ['donacion_recibida', 'diferido'],
    ['planilla_de_obra', 'porAsignar'],
  ] as const)('%s', async (contrapartida, cuenta) => {
    e.usar(contrapartida, e.c[cuenta]);
    await e.avisar(registro(EN_2026, { contrapartida }), anulacion(EN_2027, { contrapartida }));
    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c[cuenta])]);

    await e.avisar(registro(EN_2027, { clave: 'costo-2', contrapartida }));

    expect(e.ultima()).toEqual([debe(e.cuentas.activo), haber(e.c[cuenta])]);
    expect([e.ajustes(), e.hechos.avisos.size]).toEqual([0, 0]);
  });
});

describe('los eventos anteriores se contabilizan como antes', () => {
  it('versión 1: contra la puente', async () => {
    const envio = { version: 1 };
    const costo = { contrapartida: null };
    await e.avisar(registro({ ...EN_2026, ...envio }, costo), anulacion({ ...EN_2027, ...envio }, costo));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.cuentas.puente)]);
  });

  it('versión 2 en los dos: la procedencia (límite conocido)', async () => {
    await e.avisar(registro({ ...EN_2026, version: 2 }), anulacion({ ...EN_2027, version: 2 }));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.sueldos)]);
    expect(e.utilidad(2027)).toBe(-100_000);
  });

  it('un costo de 2026 registrado en 2027 con la versión 2 y anulado con la 3 se compensa', async () => {
    await e.avisar(registro({ ...EN_2027, version: 2 }), anulacion({ fecha: '2027-04-01' }));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.sueldos)]);
    expect([e.utilidad(2027), e.ajustes()]).toEqual([0, 0]);
  });

  it('un registro de 2026 de la versión 2 anulado en 2027 con la 3 va a ajustes', async () => {
    await e.avisar(registro({ ...EN_2026, version: 2 }), anulacion(EN_2027));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.ajustes)]);
  });
});

describe('lo que queda con error y se reprocesa', () => {
  it('sin cuenta de ajustes queda con falta_enlace y luego se contabiliza', async () => {
    e.enlaces.quitar('ajustes_de_ejercicios_anteriores');
    const baja = anulacion(EN_2027);
    await e.avisar(registro(EN_2026), baja);
    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });

    e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', e.c.ajustes);
    await e.reprocesar();

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.ajustes)]);
  });

  it('el registro y la anulación pendientes con el año ya cerrado quedan en cero contra ajustes', async () => {
    e.enlaces.quitar('costos_manuales_de_activos', 'planilla_de_obra');
    await e.avisar(registro(EN_2026), anulacion(EN_2027));
    e.cerrarEl(2026, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);

    e.usar('planilla_de_obra', e.c.sueldos);
    await e.reprocesar();

    expect(e.partidasAutomaticas()).toHaveLength(2);
    expect([e.utilidad(2027), e.ajustes(), e.saldo(e.cuentas.activo), e.saldo(e.c.sueldos)]).toEqual([0, 0, 0, 0]);
  });
});
