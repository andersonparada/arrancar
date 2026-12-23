import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import { armarEscenarioDeApertura } from '../../../pruebas/escenario-de-apertura.soporte.js';
import { operador } from '../../../pruebas/escenario-de-hechos.soporte.js';
import {
  aControlVarias,
  compraDeLaOtraLinea,
  controlAnulado,
  facturaDeActivo,
  facturaDeLaOtraLinea,
} from '../../../pruebas/escenario-de-salidas-de-la-puente.soporte.js';

/** CT-ORI-g, los casos de X e Y de «La vuelta» con la apertura armada: lo que ella trae no se cuenta otra vez. */
let e: Awaited<ReturnType<typeof armarEscenarioDeApertura>>;
let puente: string;
let transitoria: string;
let numero = 0;

afterEach(() => vi.useRealTimers());

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
  e = await armarEscenarioDeApertura();
  puente = (await e.crearDetalle({ codigo: '1.7', nombre: 'Puente' })).id;
  transitoria = (await e.crearDetalle({ codigo: '1.8', nombre: 'Por regularizar' })).id;
  e.enlaces.enlazar('puente_compras_de_activos', puente);
  e.enlaces.enlazar('apertura_por_regularizar', transitoria);
});

const avisar = (...eventos: EventoRegistrado[]) =>
  e.avisar(...eventos.map((evento) => Object.assign(evento, { numero: ++numero })));

const ocurrido = (instante: string, evento: EventoRegistrado) =>
  Object.assign(evento, { ocurridoEn: new Date(instante) });

const saldo = (cuentaId: string) =>
  e
    .partidasAutomaticas()
    .filter((partida) => partida.instantanea().estado === 'contabilizada')
    .flatMap((partida) => partida.instantanea().lineas)
    .filter((linea) => linea.cuentaId === cuentaId)
    .reduce((suma, linea) => suma + linea.debe - linea.haber, 0);

const X = { clave: 'costo-x', fecha: '2026-01-01' };
const Y = { clave: 'costo-y', fecha: '2026-01-01', compra: compraDeLaOtraLinea() };

/** X tiene partida propia (compra desde el inicio); Y se compró antes. Los dos van a un bien de control. */
async function armarConXeY(): Promise<void> {
  await e.armar.ejecutar(operador, await e.inicio());
  const inicio = (await e.inicio()).fecha;
  await avisar(facturaDeActivo(inicio), facturaDeLaOtraLinea('2025-11-10'));
  await avisar(ocurrido('2026-06-02T12:00:00Z', aControlVarias(inicio, [X, Y])));
}

const rearmar = async () => {
  await e.cancelar.ejecutar(operador, { inicio: await e.inicio(), motivo: 'Se cambió la fecha del inicio' });
  vi.setSystemTime(new Date('2026-06-03T12:00:00Z'));
  await e.armar.ejecutar(operador, await e.inicio());
};

describe('un bien de control de X e Y y la apertura', () => {
  it('al rearmar trae solo Y: se anula la partida de Y y X conserva la suya sin repetirse', async () => {
    await armarConXeY();
    // La compra de Y la trae la apertura: su salida va del activo por regularizar, fuera del gasto.
    expect([puente, e.cuentasDeHechos.gasto.id, transitoria].map(saldo)).toEqual([-100_000, 100_000, 100_000]);

    await rearmar();

    expect([puente, e.cuentasDeHechos.gasto.id, transitoria].map(saldo)).toEqual([0, 100_000, 0]);
  });

  it('devolver Y, recogida y salida antes de armar, va contra la transitoria; la partida de X no cambia', async () => {
    await avisar(facturaDeLaOtraLinea('2025-11-10'), facturaDeActivo('2026-01-01'));
    const control = ocurrido('2026-01-02T12:00:00Z', aControlVarias('2026-01-01', [X, Y]));
    await avisar(control);
    await e.armar.ejecutar(operador, await e.inicio());

    await avisar(ocurrido('2026-06-02T12:00:00Z', controlAnulado({ ...Y, fecha: '2026-03-25' })));

    const cuentas = [puente, transitoria, e.cuentasDeHechos.gasto.id];
    expect(cuentas.map(saldo)).toEqual([100_000, -100_000, 100_000]);
  });

  it('con el mes de la partida cerrado, el rearme se rechaza', async () => {
    await armarConXeY();
    e.periodos.poner(2026, 1, 'cerrado');

    await expect(rearmar()).rejects.toThrow();
  });
});
