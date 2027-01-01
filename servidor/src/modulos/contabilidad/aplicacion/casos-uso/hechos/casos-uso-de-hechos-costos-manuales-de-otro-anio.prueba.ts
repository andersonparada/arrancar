/**
 * CT-ORI-l: un costo manual de un activo del balance con la contrapartida de resultados y de un año anterior va a ajustes,
 * al registrarlo y al anularlo. Los números de cada caso son los del diseño (`planes-2026-12-28/restos/CT-ORI-L.md`).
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

const debe = (cuentaId: string, monto = 100_000) => [cuentaId, monto, 0];
const haber = (cuentaId: string, monto = 100_000) => [cuentaId, 0, monto];

const AVISO = 'costo_de_activo_de_ejercicio_anterior';
const EN_2026 = { fecha: '2026-11-10' };
const EN_2027 = { fecha: '2027-03-25' };
const DE_2027 = { fechaDelCosto: '2027-03-28' };

async function registradoYAnulado(contrapartida = 'planilla_de_obra') {
  const alta = registro(EN_2026, { contrapartida });
  const baja = anulacion(EN_2027, { contrapartida });
  await e.avisar(alta, baja);
  return { alta, baja };
}

describe('anulado en otro ejercicio', () => {
  it.each(['planilla_de_obra', 'donacion_recibida', 'otra'])('%s va a ajustes, con aviso', async (contrapartida) => {
    const { alta, baja } = await registradoYAnulado(contrapartida);

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.ajustes)]);
    expect([e.utilidad(2027), e.ajustes(), e.saldo(e.cuentas.activo)]).toEqual([0, 100_000, 0]);
    expect([e.hechos.avisos.get(alta.id), e.hechos.avisos.get(baja.id)]).toEqual([undefined, AVISO]);
  });

  it('en el mismo ejercicio usa las cuentas de siempre y no avisa', async () => {
    await e.avisar(registro(EN_2026), anulacion({ fecha: '2026-12-01' }));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.sueldos)]);
    expect([e.saldo(e.c.sueldos), e.ajustes(), e.saldo(e.cuentas.activo)]).toEqual([0, 0, 0]);
    expect(e.hechos.avisos.size).toBe(0);
  });
});

describe('registrado otra vez después de anularlo', () => {
  it('con la fecha de 2026 abona ajustes y todo queda en cero', async () => {
    await registradoYAnulado();
    const otra = registro(EN_2027, { clave: 'costo-2' });

    await e.avisar(otra);

    expect(e.ultima()).toEqual([debe(e.cuentas.activo), haber(e.c.ajustes)]);
    expect([e.utilidad(2027), e.ajustes(), e.saldo(e.cuentas.activo)]).toEqual([0, 0, 100_000]);
    expect(e.hechos.avisos.get(otra.id)).toBe(AVISO);
  });

  it('con una fecha de 2027 abona los sueldos de 2027 y no avisa', async () => {
    await registradoYAnulado();
    const otra = registro(EN_2027, { clave: 'costo-2', ...DE_2027 });

    await e.avisar(otra);

    expect(e.ultima()).toEqual([debe(e.cuentas.activo), haber(e.c.sueldos)]);
    expect([e.utilidad(2027), e.ajustes()]).toEqual([100_000, 100_000]);
    expect(e.hechos.avisos.has(otra.id)).toBe(false);
  });

  it.each(['2027-04-01', '2028-02-01'])('y anulado el %s vuelve a cargar ajustes', async (fecha) => {
    await registradoYAnulado();
    await e.avisar(registro(EN_2027, { clave: 'costo-2' }));

    await e.avisar(anulacion({ fecha }, { clave: 'costo-2' }));

    expect(e.ultima()).toEqual([haber(e.cuentas.activo), debe(e.c.ajustes)]);
    expect([e.utilidad(Number(fecha.slice(0, 4))), e.ajustes()]).toEqual([0, 100_000]);
  });
});

const OBRA = { enConstruccion: true };
const salidaDe = (valor: string) => ({
  salida: { evento: 'activos-fijos.activo_capitalizado', llave: 'activoId' as const, valor },
});

/** El costo `costo-1` pasa por las obras dadas en 2027: `costo-2`, `costo-3`… */
async function pasarPorObras(...obras: string[]): Promise<string> {
  let clave = 'costo-1';
  let origen = 'activo-1';
  for (const [indice, activo] of obras.entries()) {
    const nueva = `costo-${indice + 2}`;
    const comun = { ...EN_2027, ...OBRA, esReclasificacion: true, raiz: 'costo-1' };
    await e.avisar(
      anulacion({ ...comun, activo: origen }, { clave }),
      registro({ ...comun, activo }, { clave: nueva }),
    );
    [clave, origen] = [nueva, activo];
  }
  return clave;
}

describe('pasado a otra obra en otro ejercicio', () => {
  beforeEach(async () => {
    await e.avisar(registro({ ...EN_2026, ...OBRA }));
  });

  it('no cambia de cuenta de sueldos ni avisa', async () => {
    await pasarPorObras('obra-b');

    expect([e.utilidad(2027), e.ajustes(), e.saldo(e.c.obras)]).toEqual([0, 0, 100_000]);
    expect(e.hechos.avisos.size).toBe(0);
  });

  it.each([[['obra-b']], [['obra-b', 'obra-c']], [['obra-b', 'activo-1']]])(
    'y anulado después (por %j) va a ajustes contra la última obra',
    async (obras) => {
      const clave = await pasarPorObras(...obras);

      await e.avisar(anulacion({ ...EN_2027, ...OBRA, activo: obras.at(-1), raiz: 'costo-1' }, { clave }));

      expect(e.ultima()).toEqual([haber(e.c.obras), debe(e.c.ajustes)]);
      expect([e.utilidad(2027), e.ajustes(), e.saldo(e.c.obras)]).toEqual([0, 100_000, 0]);
    },
  );

  it('con el registro raíz de la versión 2, manda el año en que se registró', async () => {
    e = await armarEscenarioDeCostosManuales();
    await e.avisar(registro({ ...EN_2026, ...OBRA, version: 2 }));
    const clave = await pasarPorObras('obra-b', 'activo-1');

    await e.avisar(anulacion({ ...EN_2027, ...OBRA, raiz: 'costo-1', ...salidaDe('activo-1') }, { clave }));

    expect(e.ultima()).toEqual([haber(e.c.obras), debe(e.c.ajustes)]);
    expect([e.utilidad(2027), e.ajustes()]).toEqual([0, 100_000]);
  });
});
