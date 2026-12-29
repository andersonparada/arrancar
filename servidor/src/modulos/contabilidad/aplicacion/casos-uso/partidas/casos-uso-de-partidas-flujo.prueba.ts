import { beforeEach, describe, expect, it } from 'vitest';
import {
  AprobacionRequerida,
  AprobarLaPropia,
  EstadoDePartidaInvalido,
  PartidaDescuadrada,
  PeriodoContableCerrado,
} from '../../../dominio/errores-de-partida.js';
import { Cuenta } from '../../../dominio/cuenta.js';
import { Partida, type PartidaId } from '../../../dominio/partida.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CuentaDeControlSinPermiso, LineaSinAuxiliar } from '../../../dominio/errores-de-partida.js';
import { CuentaInactiva } from '../../../dominio/errores.js';
import { SIN_PERMISOS, armarEscenarioDePartidas, operador } from '../../../pruebas/escenario-de-partidas.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDePartidas>>;
const pedido = (cambios = {}) => ({ solicitud: e.solicitud(cambios), permisos: SIN_PERMISOS });
const otraPersona = { ...operador, usuarioId: crypto.randomUUID() };

beforeEach(async () => {
  e = await armarEscenarioDePartidas();
});

describe('contabilizar', () => {
  it('le da el número del año, correlativo y sin huecos, y se reinicia al cambiar de año', async () => {
    e.reloj.fecha = '2027-03-01';
    const primera = await e.crear.ejecutar(operador, pedido({ fecha: '2026-09-15' }));
    const segunda = await e.crear.ejecutar(operador, pedido({ fecha: '2026-10-15' }));
    const deOtroAnio = await e.crear.ejecutar(operador, pedido({ fecha: '2027-02-15' }));

    const numeros = [];
    for (const { id } of [primera, segunda, deOtroAnio]) {
      const contabilizada = await e.contabilizar.ejecutar(operador, id, SIN_PERMISOS);
      numeros.push([contabilizada.estado, contabilizada.numero, contabilizada.anioDeNumero]);
    }

    expect(numeros).toEqual([
      ['contabilizada', 1, 2026],
      ['contabilizada', 2, 2026],
      ['contabilizada', 1, 2027],
    ]);
  });

  it('no contabiliza lo que no cuadra y no gasta número', async () => {
    const mal = await e.crear.ejecutar(
      operador,
      pedido({ lineas: [{ cuentaId: e.banco.id, debe: '100.00', haber: '0' }] }),
    );
    const bien = await e.crear.ejecutar(operador, pedido());

    await expect(e.contabilizar.ejecutar(operador, mal.id, SIN_PERMISOS)).rejects.toBeInstanceOf(PartidaDescuadrada);
    expect((await e.contabilizar.ejecutar(operador, bien.id, SIN_PERMISOS)).numero).toBe(1);
  });

  it('revisa al contabilizar lo que cambió en la cuenta después de escribir el borrador', async () => {
    const { id } = await e.crear.ejecutar(operador, pedido());
    const caja = (await e.cuentas.buscarPorCodigo('1.2'))!;
    await e.cuentas.guardar(Cuenta.reconstruir({ ...caja.instantanea(), pideTercero: true }));
    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toBeInstanceOf(LineaSinAuxiliar);

    await e.cuentas.guardar(Cuenta.reconstruir({ ...caja.instantanea(), esDeControl: true }));
    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toBeInstanceOf(CuentaDeControlSinPermiso);
    const permisos = { ...SIN_PERMISOS, enCuentasDeControl: true };
    expect((await e.contabilizar.ejecutar(operador, id, permisos)).esConciliatoria).toBe(true);
  });

  it('no contabiliza en un mes cerrado ni con una cuenta que se inactivó', async () => {
    const { id } = await e.crear.ejecutar(operador, pedido());
    e.periodos.poner(2026, 9, 'cerrado');
    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toBeInstanceOf(PeriodoContableCerrado);

    e.periodos.poner(2026, 9, 'abierto');
    const caja = (await e.cuentas.buscarPorCodigo('1.2'))!;
    await e.cuentas.guardar(Cuenta.reconstruir({ ...caja.instantanea(), activo: false }));
    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toBeInstanceOf(CuentaInactiva);
    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toThrow(
      'La cuenta 1.2 Caja está inactiva: reactívela o elija otra.',
    );
  });

  it('una contabilizada no se contabiliza otra vez', async () => {
    const { id } = await e.crear.ejecutar(operador, pedido());
    await e.contabilizar.ejecutar(operador, id, SIN_PERMISOS);

    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toBeInstanceOf(EstadoDePartidaInvalido);
  });
});

describe('con aprobación', () => {
  beforeEach(() => {
    e.configuracion.aprobacion = true;
  });

  it('el borrador no se contabiliza directo: se envía y la aprueba otra persona', async () => {
    const { id } = await e.crear.ejecutar(operador, pedido());
    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toBeInstanceOf(AprobacionRequerida);

    const enviada = await e.enviar.ejecutar(operador, id);
    expect(enviada).toMatchObject({ estado: 'por_aprobar', enviadaPor: operador.usuarioId, numero: null });
    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toBeInstanceOf(EstadoDePartidaInvalido);

    const aprobada = await e.aprobar.ejecutar(otraPersona, id, { ...SIN_PERMISOS, aprobarPropias: false });
    expect(aprobada).toMatchObject({ estado: 'contabilizada', numero: 1, aprobadaPor: otraPersona.usuarioId });
    expect(e.auditoria.entradas).toEqual([]);
  });

  it('quien la envió no la aprueba sin el permiso; con él queda auditado como autorizar', async () => {
    const { id } = await e.crear.ejecutar(operador, pedido());
    await e.enviar.ejecutar(operador, id);

    await expect(e.aprobar.ejecutar(operador, id, { ...SIN_PERMISOS, aprobarPropias: false })).rejects.toBeInstanceOf(
      AprobarLaPropia,
    );
    const aprobada = await e.aprobar.ejecutar(operador, id, { ...SIN_PERMISOS, aprobarPropias: true });

    expect(aprobada.estado).toBe('contabilizada');
    expect(e.auditoria.acciones()).toEqual(['contabilidad.partidas:autorizar']);
    expect(e.auditoria.entradas[0]?.anterior).toMatchObject({ estado: 'por_aprobar' });
  });

  it('devolverla la regresa a borrador para corregirla y no se envía descuadrada', async () => {
    const mal = await e.crear.ejecutar(
      operador,
      pedido({ lineas: [{ cuentaId: e.banco.id, debe: '100.00', haber: '0' }] }),
    );
    await expect(e.enviar.ejecutar(operador, mal.id)).rejects.toBeInstanceOf(PartidaDescuadrada);

    const { id } = await e.crear.ejecutar(operador, pedido());
    await e.enviar.ejecutar(operador, id);
    const devuelta = await e.devolver.ejecutar(otraPersona, id);

    expect(devuelta).toMatchObject({ estado: 'borrador', enviadaPor: null });
    await expect(e.devolver.ejecutar(otraPersona, id)).rejects.toBeInstanceOf(EstadoDePartidaInvalido);
  });
});

describe('candado de contabilizar antes de leer el inicio (CT-4)', () => {
  const pedirOrden = async (
    hacer: (id: string) => Promise<unknown>,
    preparar: (id: string) => Promise<unknown> = async () => undefined,
  ) => {
    const { id } = await e.crear.ejecutar(operador, pedido());
    await preparar(id);
    e.inicios.bitacora.length = 0;
    await hacer(id);
    return e.inicios.bitacora;
  };

  it('contabilizar toma el candado antes de leer el inicio', async () => {
    const bitacora = await pedirOrden((id) => e.contabilizar.ejecutar(operador, id, SIN_PERMISOS));
    expect(bitacora[0]).toBe('candado');
  });

  it('aprobar toma el candado antes de leer el inicio', async () => {
    e.configuracion.aprobacion = true;
    const bitacora = await pedirOrden(
      (id) => e.aprobar.ejecutar(otraPersona, id, { ...SIN_PERMISOS, aprobarPropias: false }),
      (id) => e.enviar.ejecutar(operador, id),
    );
    expect(bitacora[0]).toBe('candado');
  });

  it('reversar a mano toma el candado antes de leer el inicio', async () => {
    const bitacora = await pedirOrden(
      (id) => e.reversar.ejecutar(operador, id, { motivo: 'Error de captura', permisos: SIN_PERMISOS }),
      (id) => e.contabilizar.ejecutar(operador, id, SIN_PERMISOS),
    );
    expect(bitacora[0]).toBe('candado');
  });
});

describe('la partida de cierre no se cambia a mano', () => {
  const vetada = { codigo: 'partida_de_cierre_no_se_cambia_a_mano' };

  /** Un borrador de cierre como los que se podían escribir antes de que el cierre lo hiciera el sistema. */
  async function borradorDeCierre(): Promise<string> {
    const { id } = await e.crear.ejecutar(operador, pedido());
    const guardada = (await e.partidas.buscar(Identificador.desde(id) as PartidaId))!;
    await e.partidas.agregar(Partida.reconstruir({ ...guardada.instantanea(), tipo: 'cierre' }));
    return id;
  }

  it('no se edita, envía ni contabiliza', async () => {
    const id = await borradorDeCierre();

    await expect(e.editar.ejecutar(operador, id, pedido())).rejects.toMatchObject(vetada);
    await expect(e.enviar.ejecutar(operador, id)).rejects.toMatchObject(vetada);
    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toMatchObject(vetada);
  });

  it('un borrador que quedó sí se elimina', async () => {
    const id = await borradorDeCierre();

    await e.eliminar.ejecutar(operador, id);

    expect(await e.partidas.buscar(Identificador.desde(id) as PartidaId)).toBeNull();
  });
});
