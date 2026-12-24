import { beforeEach, describe, expect, it } from 'vitest';
import { Cuenta } from '../../../dominio/cuenta.js';
import {
  EstadoDePartidaInvalido,
  FechaAnteriorALaOriginal,
  FechaAnteriorAlInicio,
  FechaFutura,
  PartidaInvalida,
  PartidaYaReversada,
  PeriodoContableCerrado,
} from '../../../dominio/errores-de-partida.js';
import { InicioContable } from '../../../dominio/inicio.js';
import { SIN_PERMISOS, armarEscenarioDePartidas, operador } from '../../../pruebas/escenario-de-partidas.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDePartidas>>;

async function contabilizada() {
  const borrador = await e.crear.ejecutar(operador, { solicitud: e.solicitud(), permisos: SIN_PERMISOS });
  return e.contabilizar.ejecutar(operador, borrador.id, SIN_PERMISOS);
}

beforeEach(async () => {
  e = await armarEscenarioDePartidas();
});

describe('anular', () => {
  it('conserva el número, guarda quién y por qué y deja la partida en la auditoría', async () => {
    const { id } = await contabilizada();

    const anulada = await e.anular.ejecutar(operador, id, {
      motivo: '  Se registró dos veces  ',
      permisos: SIN_PERMISOS,
    });

    expect(anulada).toMatchObject({
      estado: 'anulada',
      numero: 1,
      anuladaPor: operador.usuarioId,
      motivoDeAnulacion: 'Se registró dos veces',
    });
    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'contabilidad.partidas', registroId: id, accion: 'anular', motivo: 'Se registró dos veces' },
    ]);
    expect(e.auditoria.entradas[0]?.anterior).toMatchObject({ estado: 'contabilizada' });
  });

  it('pide el motivo y solo anula lo contabilizado', async () => {
    const { id } = await contabilizada();
    await expect(e.anular.ejecutar(operador, id, { motivo: '   ', permisos: SIN_PERMISOS })).rejects.toBeInstanceOf(
      PartidaInvalida,
    );
    await e.anular.ejecutar(operador, id, { motivo: 'Error', permisos: SIN_PERMISOS });
    await expect(
      e.anular.ejecutar(operador, id, { motivo: 'Otra vez', permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(EstadoDePartidaInvalido);

    const borrador = await e.crear.ejecutar(operador, { solicitud: e.solicitud(), permisos: SIN_PERMISOS });
    await expect(
      e.anular.ejecutar(operador, borrador.id, { motivo: 'No', permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(EstadoDePartidaInvalido);
  });

  it('con el mes cerrado no se anula: se reversa', async () => {
    const { id } = await contabilizada();
    e.periodos.poner(2026, 9, 'cerrado');

    await expect(e.anular.ejecutar(operador, id, { motivo: 'Error', permisos: SIN_PERMISOS })).rejects.toBeInstanceOf(
      PeriodoContableCerrado,
    );
    expect(e.auditoria.entradas).toEqual([]);
  });

  it('una partida que ya tiene reversa no se anula', async () => {
    const { id } = await contabilizada();
    await e.reversar.ejecutar(operador, id, { motivo: 'Corrección', permisos: SIN_PERMISOS });

    await expect(e.anular.ejecutar(operador, id, { motivo: 'Error', permisos: SIN_PERMISOS })).rejects.toBeInstanceOf(
      PartidaYaReversada,
    );
  });
});

describe('reversar', () => {
  it('crea otra partida contabilizada con las líneas invertidas y deja viva la original', async () => {
    const original = await contabilizada();

    const reversa = await e.reversar.ejecutar(operador, original.id, {
      motivo: 'Monto equivocado',
      permisos: SIN_PERMISOS,
    });

    expect(reversa).toMatchObject({
      estado: 'contabilizada',
      numero: 2,
      tipo: 'correccion',
      fecha: '2026-09-29',
      glosa: 'Reversa de la partida 1: Monto equivocado',
      reversaDeId: original.id,
      total: '100.00',
    });
    expect(reversa.lineas.map(({ cuentaCodigo, debe, haber }) => [cuentaCodigo, debe, haber])).toEqual([
      ['1.1', '0.00', '100.00'],
      ['1.2', '100.00', '0.00'],
    ]);
    const despues = await e.obtener.ejecutar(operador, original.id);
    expect(despues).toMatchObject({ estado: 'contabilizada', reversadaPorId: reversa.id });
    expect(e.auditoria.acciones()).toEqual(['contabilidad.partidas:anular']);
    expect(e.auditoria.entradas[0]).toMatchObject({ registroId: original.id, motivo: 'Monto equivocado' });
  });

  it('con una cuenta de la original ya inactiva, dice cuál es y qué hacer', async () => {
    const original = await contabilizada();
    const caja = (await e.cuentas.buscarPorCodigo('1.2'))!;
    await e.cuentas.guardar(Cuenta.reconstruir({ ...caja.instantanea(), activo: false }));

    const pedido = { motivo: 'Error', permisos: SIN_PERMISOS };
    await expect(e.reversar.ejecutar(operador, original.id, pedido)).rejects.toThrow(
      'La cuenta 1.2 Caja está inactiva y la usó la partida original. Reactívela y vuelva a intentarlo. ' +
        'Si al final queda con saldo, trasládelo.',
    );
  });

  it('se reversa una sola vez y solo lo contabilizado', async () => {
    const original = await contabilizada();
    await e.reversar.ejecutar(operador, original.id, { motivo: 'Una', permisos: SIN_PERMISOS });
    await expect(
      e.reversar.ejecutar(operador, original.id, { motivo: 'Dos', permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(PartidaYaReversada);

    const borrador = await e.crear.ejecutar(operador, { solicitud: e.solicitud(), permisos: SIN_PERMISOS });
    await expect(
      e.reversar.ejecutar(operador, borrador.id, { motivo: 'No', permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(EstadoDePartidaInvalido);
  });

  it('va en un período abierto: con el del original cerrado cae en la fecha que se pida', async () => {
    const original = await contabilizada();
    e.periodos.poner(2026, 9, 'cerrado');

    await expect(
      e.reversar.ejecutar(operador, original.id, { motivo: 'Error', permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(PeriodoContableCerrado);
    e.reloj.fecha = '2026-10-05';
    const reversa = await e.reversar.ejecutar(operador, original.id, { motivo: 'Error', permisos: SIN_PERMISOS });
    expect(reversa).toMatchObject({ fecha: '2026-10-05', mes: 10 });
  });

  it('no admite una fecha anterior a la de la partida original', async () => {
    const original = await contabilizada();

    await expect(
      e.reversar.ejecutar(operador, original.id, { motivo: 'Error', fecha: '2026-01-15', permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(FechaAnteriorALaOriginal);
  });

  it('pide el motivo y no admite fecha futura', async () => {
    const original = await contabilizada();
    await expect(
      e.reversar.ejecutar(operador, original.id, { motivo: ' ', permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(PartidaInvalida);
    await expect(
      e.reversar.ejecutar(operador, original.id, { motivo: 'Error', fecha: '2026-10-01', permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(FechaFutura);
  });
});

describe('el inicio de la contabilidad', () => {
  const moverInicioA = async (fecha: string) => {
    const actual = await e.inicios.obtener();
    await e.inicios.guardar(InicioContable.reconstruir({ ...actual!.instantanea(), fecha }));
  };

  it('no admite una partida manual anterior al inicio', async () => {
    await expect(
      e.crear.ejecutar(operador, { solicitud: e.solicitud({ fecha: '2019-05-10' }), permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(FechaAnteriorAlInicio);
  });

  it('la reversa no puede quedar antes del inicio', async () => {
    const original = await contabilizada();
    await moverInicioA('2026-09-20');

    await expect(
      e.reversar.ejecutar(operador, original.id, { motivo: 'Error', fecha: '2026-09-16', permisos: SIN_PERMISOS }),
    ).rejects.toBeInstanceOf(FechaAnteriorAlInicio);
  });

  it('al contabilizar se vuelve a revisar la apertura contra el inicio vigente', async () => {
    const borrador = await e.crear.ejecutar(operador, {
      solicitud: e.solicitud({ tipo: 'apertura', fecha: '2026-01-01' }),
      permisos: SIN_PERMISOS,
    });
    await moverInicioA('2026-03-01');

    await expect(e.contabilizar.ejecutar(operador, borrador.id, SIN_PERMISOS)).rejects.toBeInstanceOf(
      FechaAnteriorAlInicio,
    );
  });
});
