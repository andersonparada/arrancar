import { beforeEach, describe, expect, it } from 'vitest';
import { CuentaDeControlSinPermiso, PartidaAutomaticaNoSeCambiaAMano } from '../../../dominio/errores-de-partida.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Partida, type PartidaId } from '../../../dominio/partida.js';
import { SIN_PERMISOS, armarEscenarioDePartidas, operador } from '../../../pruebas/escenario-de-partidas.soporte.js';

const CON_CONTROL = { ...SIN_PERMISOS, enCuentasDeControl: true };

let e: Awaited<ReturnType<typeof armarEscenarioDePartidas>>;

/** Una partida contabilizada por quien sí tiene el permiso, que mueve una cuenta de control. */
async function contabilizadaEnControl() {
  const control = await e.crearDetalle({ codigo: '1.3', nombre: 'Proveedores', esDeControl: true });
  const lineas = [
    { cuentaId: control.id, debe: '5', haber: '0' },
    { cuentaId: e.caja.id, debe: '0', haber: '5' },
  ];
  const borrador = await e.crear.ejecutar(operador, { solicitud: e.solicitud({ lineas }), permisos: CON_CONTROL });
  return e.contabilizar.ejecutar(operador, borrador.id, CON_CONTROL);
}

beforeEach(async () => {
  e = await armarEscenarioDePartidas();
});

describe('anular y reversar partidas que mueven cuentas de control', () => {
  it('sin el permiso no se anula ni se reversa; con él sí', async () => {
    const { id } = await contabilizadaEnControl();

    await expect(e.anular.ejecutar(operador, id, { motivo: 'Error', permisos: SIN_PERMISOS })).rejects.toBeInstanceOf(
      CuentaDeControlSinPermiso,
    );
    await expect(e.reversar.ejecutar(operador, id, { motivo: 'Error', permisos: SIN_PERMISOS })).rejects.toBeInstanceOf(
      CuentaDeControlSinPermiso,
    );
    expect(e.auditoria.entradas).toEqual([]);

    const reversa = await e.reversar.ejecutar(operador, id, { motivo: 'Error', permisos: CON_CONTROL });
    expect(reversa).toMatchObject({ estado: 'contabilizada', esConciliatoria: true });
  });

  it('con el permiso anula', async () => {
    const { id } = await contabilizadaEnControl();
    const anulada = await e.anular.ejecutar(operador, id, { motivo: 'Error', permisos: CON_CONTROL });
    expect(anulada.estado).toBe('anulada');
  });

  it('sin cuentas de control no pide el permiso', async () => {
    const borrador = await e.crear.ejecutar(operador, { solicitud: e.solicitud(), permisos: SIN_PERMISOS });
    const { id } = await e.contabilizar.ejecutar(operador, borrador.id, SIN_PERMISOS);
    const anulada = await e.anular.ejecutar(operador, id, { motivo: 'Error', permisos: SIN_PERMISOS });
    expect(anulada.estado).toBe('anulada');
  });
});

describe('partidas automáticas', () => {
  it('no se anulan ni se reversan a mano, ni con el permiso de control', async () => {
    const borrador = await e.crear.ejecutar(operador, { solicitud: e.solicitud(), permisos: SIN_PERMISOS });
    const { id } = await e.contabilizar.ejecutar(operador, borrador.id, SIN_PERMISOS);
    const original = await e.partidas.buscarParaCambiar(Identificador.desde(id) as PartidaId);
    await e.partidas.agregar(Partida.reconstruir({ ...original!.instantanea(), tipo: 'automatica' }));

    await expect(e.anular.ejecutar(operador, id, { motivo: 'Error', permisos: CON_CONTROL })).rejects.toBeInstanceOf(
      PartidaAutomaticaNoSeCambiaAMano,
    );
    await expect(e.reversar.ejecutar(operador, id, { motivo: 'Error', permisos: CON_CONTROL })).rejects.toBeInstanceOf(
      PartidaAutomaticaNoSeCambiaAMano,
    );
  });
});
