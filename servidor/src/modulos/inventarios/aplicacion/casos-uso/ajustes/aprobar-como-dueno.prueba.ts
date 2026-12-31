/** INV-DUENO: quien registró un ajuste solo actúa sobre él, sin otra persona, si es el dueño nombrado. */
import { beforeEach, describe, expect, it } from 'vitest';
import { APROBADO_POR_EL_DUENO } from '../../../dominio/ajuste.js';
import { AnularLoPropio, AprobarLoPropio, MotivoParaAprobarLoPropio } from '../../../dominio/errores-de-ajuste.js';
import { EscenarioDeAjustes } from '../../../pruebas/escenario-de-ajustes.js';
import { AprobarAjuste } from './aprobar-ajuste.js';
import { AnularAjuste } from './rechazar-y-anular-ajuste.js';
import { sobreLoPropio } from './sobre-lo-propio.js';

let e: EscenarioDeAjustes;
let ajusteId: string;

beforeEach(async () => {
  e = new EscenarioDeAjustes();
  await e.registrarEntrada();
  ajusteId = (await e.registrarAjuste([e.linea('-10')])).id;
});

const aprobarLoSuyo = (motivo?: string) =>
  new AprobarAjuste(e.dependenciasDeAjustes).ejecutar(e.operador, { ajusteId, motivo }, e.vista);

const anularLoSuyo = () =>
  new AnularAjuste(e.dependenciasDeAjustes).ejecutar(e.operador, { ajusteId, motivo: 'Mal' }, e.vista);

describe('el dueño nombrado con su propio ajuste', () => {
  it('un empleado no lo aprueba ni lo anula', async () => {
    await expect(aprobarLoSuyo('Trabajo solo')).rejects.toThrow(AprobarLoPropio);

    await e.aprobarAjuste(ajusteId);
    await expect(anularLoSuyo()).rejects.toThrow(AnularLoPropio);
  });

  it('el dueño lo aprueba escribiendo el motivo, y la auditoría dice que fue sin otra persona', async () => {
    e.politica.esElDueno = true;

    await expect(aprobarLoSuyo()).rejects.toThrow(MotivoParaAprobarLoPropio);
    expect((await aprobarLoSuyo('Trabajo solo')).estado).toBe('aprobado');
    expect(e.auditoria.entradas.at(-1)?.motivo).toBe(`${APROBADO_POR_EL_DUENO}. Trabajo solo`);
  });

  it('el dueño anula lo que otro le aprobó, y queda dicho', async () => {
    await e.aprobarAjuste(ajusteId);
    e.politica.esElDueno = true;

    expect((await anularLoSuyo()).estado).toBe('anulado');
    expect(e.auditoria.entradas.at(-1)?.motivo).toBe('Hecho por el dueño, sin otra persona. Mal');
  });

  it('el que aprueba lo de otra persona no lleva marca, aunque sea el dueño', async () => {
    e.politica.esElDueno = true;

    await e.aprobarAjuste(ajusteId);

    expect(e.auditoria.entradas.at(-1)?.motivo).toBeUndefined();
  });

  it('con la variable encendida no hay excepción: no pide motivo ni se marca', async () => {
    Object.assign(e.politica, { esElDueno: true });
    e.politica.politica.aprobarLoPropio = true;

    const propio = await sobreLoPropio(e.politica, e.operador, e.operador.usuarioId);

    expect(propio).toEqual({ permitido: true, porElDueno: false });
    expect((await aprobarLoSuyo()).estado).toBe('aprobado');
  });
});
