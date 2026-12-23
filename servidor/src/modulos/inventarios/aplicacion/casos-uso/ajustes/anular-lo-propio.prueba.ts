import { beforeEach, describe, expect, it } from 'vitest';
import { AnularLoPropio } from '../../../dominio/errores-de-ajuste.js';
import { EscenarioDeAjustes } from '../../../pruebas/escenario-de-ajustes.js';
import { AnularAjuste } from './rechazar-y-anular-ajuste.js';

let e: EscenarioDeAjustes;
let ajusteId: string;

beforeEach(async () => {
  e = new EscenarioDeAjustes();
  await e.registrarEntrada();
  ajusteId = (await e.registrarAjuste([e.linea('-10')])).id;
});

const anularQuienRegistro = () =>
  new AnularAjuste(e.dependenciasDeAjustes).ejecutar(e.operador, { ajusteId, motivo: 'Mal' }, e.vista);

describe('AnularAjuste: nadie anula solo lo que registró', () => {
  it('quien registró no anula lo que otro aprobó, y sigue aprobado', async () => {
    await e.aprobarAjuste(ajusteId);

    await expect(anularQuienRegistro()).rejects.toThrow(AnularLoPropio);
    expect((await e.ajustes.obtener(ajusteId)).estado).toBe('aprobado');
  });

  it.each([{ aprobarLoPropio: true }, { requiereAprobacion: false }])('con %j sí lo anula', async (cambio) => {
    await e.aprobarAjuste(ajusteId);
    Object.assign(e.politica.politica, cambio);

    expect((await anularQuienRegistro()).estado).toBe('anulado');
  });

  it('el que registró y aprobó la misma persona lo anula ella', async () => {
    e.politica.politica.aprobarLoPropio = true;
    await e.aprobarAjuste(ajusteId, e.operador);
    e.politica.politica.aprobarLoPropio = false;

    expect((await anularQuienRegistro()).estado).toBe('anulado');
  });
});
