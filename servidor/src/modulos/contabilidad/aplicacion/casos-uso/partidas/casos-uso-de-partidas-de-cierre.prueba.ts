/** Las partidas de cierre y de traslado las escribe el sistema: no se cambia a mano, y anular respeta el orden de los candados. */
import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Partida, type PartidaId } from '../../../dominio/partida.js';
import { SIN_PERMISOS, armarEscenarioDePartidas, operador } from '../../../pruebas/escenario-de-partidas.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDePartidas>>;
const pedido = () => ({ solicitud: e.solicitud(), permisos: SIN_PERMISOS });
const otraPersona = { ...operador, usuarioId: crypto.randomUUID() };
const cambio = { motivo: 'Error de captura', permisos: SIN_PERMISOS };
const vetada = { codigo: 'partida_de_cierre_no_se_cambia_a_mano' };

beforeEach(async () => {
  e = await armarEscenarioDePartidas();
});

const borrador = async () => (await e.crear.ejecutar(operador, pedido())).id;

/** Cambia el tipo de una partida ya guardada, en el estado en que esté. */
async function volver(tipo: 'cierre' | 'traslado', id: string): Promise<void> {
  const guardada = (await e.partidas.buscar(Identificador.desde(id) as PartidaId))!;
  await e.partidas.agregar(Partida.reconstruir({ ...guardada.instantanea(), tipo }));
}

describe.each(['cierre', 'traslado'] as const)('la partida de %s no se cambia a mano', (tipo) => {
  /** Un borrador de cierre como los que se podían escribir antes de que el cierre lo hiciera el sistema. */
  async function borradorDeCierre(): Promise<string> {
    const id = await borrador();
    await volver(tipo, id);
    return id;
  }

  it('no se edita, envía ni contabiliza', async () => {
    const id = await borradorDeCierre();

    await expect(e.editar.ejecutar(operador, id, pedido())).rejects.toMatchObject(vetada);
    await expect(e.enviar.ejecutar(operador, id)).rejects.toMatchObject(vetada);
    await expect(e.contabilizar.ejecutar(operador, id, SIN_PERMISOS)).rejects.toMatchObject(vetada);
  });

  it('por aprobar no se aprueba', async () => {
    e.configuracion.aprobacion = true;
    const id = await borrador();
    await e.enviar.ejecutar(operador, id);
    await volver(tipo, id);

    const aprobar = e.aprobar.ejecutar(otraPersona, id, { ...SIN_PERMISOS, aprobarPropias: false });

    await expect(aprobar).rejects.toMatchObject(vetada);
  });

  it('contabilizada no se anula ni se reversa', async () => {
    const id = await borrador();
    await e.contabilizar.ejecutar(operador, id, SIN_PERMISOS);
    await volver(tipo, id);

    await expect(e.anular.ejecutar(operador, id, cambio)).rejects.toMatchObject(vetada);
    await expect(e.reversar.ejecutar(operador, id, cambio)).rejects.toMatchObject(vetada);
    expect(e.auditoria.entradas).toEqual([]);
  });

  it('un borrador que quedó sí se elimina', async () => {
    const id = await borradorDeCierre();

    await e.eliminar.ejecutar(operador, id);

    expect(await e.partidas.buscar(Identificador.desde(id) as PartidaId)).toBeNull();
  });
});

describe('anular una partida', () => {
  it('toma el candado de contabilizar antes de bloquear la partida, como quien contabiliza', async () => {
    const id = await borrador();
    await e.contabilizar.ejecutar(operador, id, SIN_PERMISOS);
    const buscar = e.partidas.buscarParaCambiar.bind(e.partidas);
    e.partidas.buscarParaCambiar = (partidaId) => {
      e.inicios.bitacora.push('partida');
      return buscar(partidaId);
    };
    e.inicios.bitacora.length = 0;

    await e.anular.ejecutar(operador, id, cambio);

    expect(e.inicios.bitacora.slice(0, 2)).toEqual(['candado', 'partida']);
  });
});
