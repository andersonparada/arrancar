import { beforeEach, describe, expect, it } from 'vitest';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import {
  armarEscenarioDeCostoAsignado,
  delMovimiento,
  movimiento,
  nota,
} from '../../../pruebas/escenario-de-costo-asignado.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeCostoAsignado>>;
let e: Escenario['e'];
let cuentas: Escenario['cuentas'];
let armarAperturaEn: Escenario['armarAperturaEn'];
let haberDelCosto: Escenario['haberDelCosto'];

beforeEach(async () => {
  ({ e, cuentas, armarAperturaEn, haberDelCosto } = await armarEscenarioDeCostoAsignado());
});

describe('partida del origen corregida', () => {
  it('si la corrección la pasa a otro ejercicio, el costo asignado vuelve a planearse', async () => {
    const registrado = movimiento({ fecha: '2027-01-05' });
    const costo = delMovimiento({ fecha: '2027-02-10' });
    await e.avisar(registrado, costo);
    expect(haberDelCosto()).toEqual([[e.cuentasDeHechos.gasto.id, 112_000]]);

    const corregido = eventoRegistrado('bancos.movimiento_corregido', {
      empresaId: 'e',
      movimientoId: 'mov-1',
      antes: nota({ fecha: '2027-01-05' }),
      despues: nota({ fecha: '2026-12-20' }),
    });
    await e.avisar(corregido);

    expect(haberDelCosto()).toEqual([[cuentas.otrosIngresos, 112_000]]);
    const reversas = e.partidasAutomaticas().filter((p) => p.instantanea().reversaDeId !== null);
    expect(reversas).toHaveLength(1);
  });
});

/** Arma (o vuelve a armar) la apertura en esa fecha: lo ocurrido antes queda recogido por ella. */
async function rearmarAperturaEn(fecha: string) {
  (await e.inicios.obtener())!.desmarcarIniciada();
  await armarAperturaEn(fecha);
}

const corregido = (antes: string, despues: string) =>
  eventoRegistrado('bancos.movimiento_corregido', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', antes: nota({ fecha: antes }) },
    despues: nota({ fecha: despues }),
  });

const partidasDeAsignaciones = () =>
  e
    .partidasAutomaticas()
    .map((partida) => partida.instantanea())
    .filter((partida) => partida.origenModulo === 'cultivos.asignaciones');

const fechas = () => partidasDeAsignaciones().map((partida) => partida.fecha);

/** Lo que las partidas automáticas dejan en una cuenta (debe menos haber), sumando reversas. */
const netoDe = (cuentaId: string) =>
  e
    .partidasAutomaticas()
    .filter((partida) => partida.instantanea().estado === 'contabilizada')
    .flatMap((partida) => partida.lineas)
    .filter((linea) => linea.cuentaId === cuentaId)
    .reduce((suma, linea) => suma + linea.debe - linea.haber, 0);

describe('replaneo de una asignación con fecha anterior al inicio', () => {
  const asignadoTarde = () => delMovimiento({ fecha: '2025-12-20' });

  it('la registrada tarde se vuelve a planear con fecha = inicio: ninguna partida queda antes', async () => {
    await armarAperturaEn('2000-01-01');
    await e.avisar(movimiento({ fecha: '2025-12-10' }), asignadoTarde());

    await e.avisar(corregido('2025-12-10', '2025-12-11'));

    expect(fechas()).toEqual(['2026-01-01', '2026-01-01', '2026-01-01']);
    expect(partidasDeAsignaciones()[2]!.fechaDelHecho).toBe('2026-01-01');
    expect(haberDelCosto()).toEqual([[e.cuentasDeHechos.gasto.id, 112_000]]);
  });

  it('con el mes del inicio cerrado, la reversa y la nueva van al primer día abierto', async () => {
    await armarAperturaEn('2000-01-01');
    await e.avisar(movimiento({ fecha: '2025-12-10' }), asignadoTarde());
    e.periodos.poner(2026, 1, 'cerrado');

    await e.avisar(corregido('2025-12-10', '2025-12-11'));

    expect(fechas()).toEqual(['2026-01-01', '2026-02-01', '2026-02-01']);
  });

  it('si ya no le toca partida, solo queda la reversa y el hecho pasa a anterior_al_inicio', async () => {
    await armarAperturaEn('2000-01-01');
    const costo = asignadoTarde();
    await e.avisar(movimiento({ fecha: '2025-12-10' }), costo);
    await rearmarAperturaEn('2026-12-01');

    await e.avisar(corregido('2025-12-10', '2026-02-01'));

    expect(partidasDeAsignaciones().map((partida) => partida.reversaDeId !== null)).toEqual([false, true]);
    expect(e.hechos.de(costo.id)?.estado).toBe('anterior_al_inicio');
    expect(netoDe(cuentas.enProceso)).toBe(0);
  });

  it('si la corrección lleva el origen antes del inicio sin partida nueva, el Haber pasa a la transitoria', async () => {
    await armarAperturaEn('2026-12-01');
    await e.avisar(movimiento({ fecha: '2026-01-10' }), delMovimiento());

    await e.avisar(corregido('2026-01-10', '2025-12-20'));

    expect(haberDelCosto()).toEqual([[cuentas.transitoria, 112_000]]);
    expect(netoDe(e.cuentasDeHechos.gasto.id)).toBe(0);
  });
});
