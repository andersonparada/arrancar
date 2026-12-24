/** CT-ORI-u: regenerar el mes de una nota no borra lo contabilizado después, en otro mes, sobre la misma nota. */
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
import { regenerar } from '../../../pruebas/regeneracion.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

usarEscenarioDeReclasificacion();

/** La nota del 10/03 pasa de Q1,000.00 a Q800.00, y del concepto `antes` a `despues`. */
const corregida = (antes = 'x', despues = antes) =>
  eventoRegistrado('bancos.movimiento_corregido', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', antes: registrada('2026-03-10', [concepto(antes)]).datos },
    despues: registrada('2026-03-10', [concepto(despues, 80_000)]).datos,
  });

const cambioA = (fecha: string, antes: string, despues: string) =>
  reclasificada(fecha, {
    ...{ montoCentavos: 80_000, conceptosAntes: [concepto(antes, 80_000)] },
    conceptosDespues: [concepto(despues, 80_000)],
  });

const saldos = (...ids: string[]) => ids.map((id) => saldoDe(e, id));
const estado = (id: string) => e.hechos.de(id)?.estado;

/** Ningún hecho se queda `contabilizado` sin una partida vigente que lo diga. */
const conPartida = (...ids: string[]) => {
  const vigentes = e.partidasAutomaticas().filter((p) => p.instantanea().estado === 'contabilizada');
  return ids.every((id) => vigentes.some((p) => p.instantanea().hechoEventoId === id));
};

const CASOS = [
  ['en el mismo año, mes posterior abierto', { fecha: '2026-04-02', cerrado: false }],
  ['en el mismo año, mes posterior cerrado', { fecha: '2026-04-02', cerrado: true }],
  ['en otro año, mes posterior abierto', { fecha: '2027-02-02', cerrado: false }],
  ['en otro año, mes posterior cerrado', { fecha: '2027-02-02', cerrado: true }],
] as const;

const cerrarElMesDe = (fecha: string) => {
  const [anio, mes] = fecha.split('-').map(Number) as [number, number];
  e.periodos.poner(anio, mes, 'cerrado');
};

describe.each(CASOS)('regenerar el mes de una nota corregida y reclasificada después, %s', (_, { fecha, cerrado }) => {
  const preparar = async (nuevo: string) => {
    enlazarConcepto('z', cuentas[nuevo as 'b1']);
    const [alta, correccion, cambio] = [registrada(), corregida(), cambioA(fecha, 'x', 'z')];
    await e.avisar(alta, correccion, cambio);
    if (cerrado) cerrarElMesDe(fecha);
    return { correccion, cambio };
  };

  it('a una cuenta de balance, rehace la corrección y después el cambio', async () => {
    const { correccion, cambio } = await preparar('b1');
    const antes = saldos(cuentas.c1, cuentas.b1, cuentas.ajustes);

    const resultado = await regenerar(e, 2026, 3);

    expect(resultado.reproceso).toMatchObject({ contabilizados: 2, conError: 0 });
    expect(saldos(cuentas.c1, cuentas.b1, cuentas.ajustes)).toEqual(antes);
    expect(antes).toEqual(fecha < '2027' ? [0, 80_000, 0] : [80_000, 80_000, -80_000]);
    expect([estado(correccion.id), estado(cambio.id)]).toEqual(['contabilizado', 'contabilizado']);
    expect(conPartida(correccion.id, cambio.id)).toBe(true);
  });

  it('a otra cuenta de resultados, no pierde el cambio', async () => {
    const { cambio } = await preparar('d');

    await regenerar(e, 2026, 3);

    // En otro año no se mueven resultados: no hubo partida ni la hay ahora.
    expect(saldos(cuentas.c1, cuentas.d)).toEqual(fecha < '2027' ? [0, 80_000] : [80_000, 0]);
    expect(estado(cambio.id)).toBe(fecha < '2027' ? 'contabilizado' : 'sin_partida');
  });
});

describe('lo que sale sigue la cuenta de la corrección', () => {
  it('si la corrección cambió de concepto, el cambio rehecho sale del nuevo', async () => {
    enlazarConcepto('w', cuentas.b1);
    enlazarConcepto('z', cuentas.b2);
    await e.avisar(registrada(), corregida('x', 'w'), cambioA('2026-04-02', 'w', 'z'));
    enlazarConcepto('w', cuentas.b3);

    await regenerar(e, 2026, 3);

    expect(saldos(cuentas.c1, cuentas.b1, cuentas.b2, cuentas.b3)).toEqual([0, 0, 80_000, 0]);
  });

  it('dos cambios en meses distintos se rehacen en orden', async () => {
    enlazarConcepto('z', cuentas.b2);
    const cambios = [cambioA('2026-04-02', 'x', 'y'), cambioA('2026-05-02', 'y', 'z')];
    await e.avisar(registrada(), corregida(), ...cambios);

    const resultado = await regenerar(e, 2026, 3);

    expect(resultado.reproceso).toMatchObject({ contabilizados: 3, conError: 0 });
    expect(saldos(cuentas.c1, cuentas.d, cuentas.b2)).toEqual([0, 0, 80_000]);
    expect(conPartida(...cambios.map(({ id }) => id))).toBe(true);
  });

  it('el cambio que se devuelve va antes que otro que ya esperaba, en la misma corrida', async () => {
    const [primero, segundo] = [cambioA('2026-04-02', 'x', 'y'), cambioA('2026-05-02', 'y', 'w')];
    await e.avisar(registrada(), corregida(), primero, segundo);
    expect(e.hechos.de(segundo.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
    enlazarConcepto('w', cuentas.b1);

    const resultado = await regenerar(e, 2026, 3);

    expect(resultado.reproceso).toMatchObject({ contabilizados: 3, conError: 0 });
    expect(saldos(cuentas.c1, cuentas.d, cuentas.b1)).toEqual([0, 0, 80_000]);
  });

  it('si el cambio no se puede rehacer, queda visible con su error', async () => {
    const cambio = cambioA('2026-04-02', 'x', 'y');
    await e.avisar(registrada(), corregida(), cambio);
    e.enlaces.quitar('concepto_bancario', 'y');

    await regenerar(e, 2026, 3);

    expect(e.hechos.de(cambio.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
    expect(saldos(cuentas.c1, cuentas.d)).toEqual([80_000, 0]);
  });

  it('regenerar el mes del alta no toca el cambio posterior', async () => {
    await e.avisar(registrada(), reclasificada('2026-04-02', de('x', 'y')));

    await regenerar(e, 2026, 3);

    expect(saldos(cuentas.c1, cuentas.d)).toEqual([0, 100_000]);
  });
});

const ANULACIONES = [
  ['anular la nota con inverso', 'bancos.movimiento_anulado', { forma: 'con_inverso', fecha: '2026-04-05' }],
  ['anular la nota sin inverso', 'bancos.movimiento_anulado', { forma: 'sin_inverso', fecha: '2026-04-05' }],
  [
    'eliminar la nota',
    'bancos.movimiento_eliminado',
    { fechaOriginal: '2026-03-10', causa: 'eliminacion', transferenciaId: null },
  ],
] as const;

describe.each(ANULACIONES)('un cambio con error reprocesado después de %s', (_, nombre, datos) => {
  it('queda sin partida y la nota en cero', async () => {
    const cambio = reclasificada('2026-04-02', de('x', 'w'));
    await e.avisar(registrada(), cambio);
    await e.avisar(eventoRegistrado(nombre, { movimientoId: 'mov-1', ...datos }));
    enlazarConcepto('w', cuentas.b1);

    await e.reprocesar();

    expect(estado(cambio.id)).toBe('sin_partida');
    expect(saldos(cuentas.c1, cuentas.b1)).toEqual([0, 0]);
  });
});
