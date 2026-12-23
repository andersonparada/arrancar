import { beforeEach, describe, expect, it, vi } from 'vitest';
import { escenarioDePrecios, operador, vista } from '../../../pruebas/escenario-de-precios.js';
import { AnularPrecioDeLabor } from '../precios-de-labor/anular-precio.js';
import { EditarForma } from './editar-forma.js';
import { EliminarForma } from './eliminar-forma.js';

const escenario = escenarioDePrecios();
let formaId: string;

beforeEach(async () => {
  await escenario.reiniciar();
  formaId = await escenario.crearForma();
});

/** En qué orden se toman las filas durante ese trabajo. */
async function candadosDe(trabajo: () => Promise<unknown>): Promise<string[]> {
  const { labores } = escenario.mundo;
  const tomadas: string[] = [];
  const { bloquear, bloquearForma } = labores;
  vi.spyOn(labores, 'bloquear').mockImplementation(async (id) => {
    tomadas.push('labor');
    return bloquear(id);
  });
  vi.spyOn(labores, 'bloquearForma').mockImplementation(async (id) => {
    tomadas.push('forma');
    return bloquearForma(id);
  });
  await trabajo();
  vi.restoreAllMocks();
  return tomadas;
}

describe('orden de los candados: siempre primero la labor', () => {
  it('al poner y al anular un precio', async () => {
    let precioId = '';
    const alPoner = await candadosDe(async () => {
      precioId = (await escenario.poner(formaId)).precio.id;
    });
    const anulacion = new AnularPrecioDeLabor(escenario.mundo.dependencias);
    const alAnular = await candadosDe(() => anulacion.ejecutar(operador, { precioId, motivo: 'mal escrito' }, vista));

    expect([alPoner, alAnular]).toEqual([
      ['labor', 'forma'],
      ['labor', 'forma'],
    ]);
  });

  it('al editar, inactivar y eliminar una forma', async () => {
    const { dependencias } = escenario.mundo;
    const pedida = { laborId: escenario.laborId, formaId };
    const actual = (await dependencias.consultas.obtener(escenario.laborId)).formas[0]!;
    const { id, laborId, activo, conceptoNombre, preciosVigentes, preciosProximos, ...solicitud } = actual;

    const alEditar = await candadosDe(() =>
      new EditarForma(dependencias).ejecutar(operador, { ...pedida, solicitud, vista }),
    );
    const alInactivar = await candadosDe(() => escenario.inactivar(formaId));
    const alEliminar = await candadosDe(() => new EliminarForma(dependencias).ejecutar(operador, pedida));

    for (const tomadas of [alEditar, alInactivar, alEliminar]) expect(tomadas).toEqual(['labor', 'forma']);
  });
});
