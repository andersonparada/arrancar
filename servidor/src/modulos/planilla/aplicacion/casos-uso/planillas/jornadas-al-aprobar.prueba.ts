import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { JornadaPendiente } from '../../puertos/puertos-de-jornadas-al-aprobar.js';
import { exigirJornadasRepartidas } from './jornadas-al-aprobar.js';

const operador = {} as Operador;
const planillaDe = (tipo: string) => ({ tipo, id: { valor: 'p' } }) as unknown as PropiedadesDePlanilla;
const pendiente: JornadaPendiente = {
  jornadaId: 'j',
  cuadrilla: 'Carga',
  fecha: '2026-03-02',
  personas: 2,
  pendiente: 'sin_repartir',
};

function dobles(alAprobar: 'bloquear' | 'avisar', pendientes = [pendiente]) {
  const registrar = vi.fn(async () => undefined);
  const jornadas = {
    pendientes: vi.fn(async () => pendientes),
    visibles: async () => new Set<string>(),
    alAprobarSinRepartir: async () => alAprobar,
  };
  return { jornadas, auditoria: { registrar }, registrar };
}

describe('las jornadas al aprobar', () => {
  it('un finiquito no paga días y no se revisa', async () => {
    const d = dobles('bloquear');

    await exigirJornadasRepartidas(d, operador, { planilla: planillaDe('finiquito') });

    expect(d.jornadas.pendientes).not.toHaveBeenCalled();
  });

  it('con «avisar» exige un motivo y lo deja en la auditoría con la lista', async () => {
    const d = dobles('avisar');
    const planilla = planillaDe('ordinaria');

    await expect(exigirJornadasRepartidas(d, operador, { planilla, motivo: ' corto ' })).rejects.toMatchObject({
      codigo: 'jornadas_sin_repartir',
      detalles: { campo: 'motivoJornadasSinRepartir' },
    });
    await exigirJornadasRepartidas(d, operador, { planilla, motivo: 'Se pagan el viernes' });

    expect(d.registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        anterior: { jornadasSinRepartir: [pendiente], motivo: 'Se pagan el viernes' },
      }),
    );
  });

  it('con «bloquear» no deja ni con motivo, y lo anterior al período no detiene', async () => {
    const planilla = planillaDe('ordinaria');
    const bloquea = exigirJornadasRepartidas(dobles('bloquear'), operador, {
      planilla,
      motivo: 'Se pagan el viernes',
    });
    await expect(bloquea).rejects.toMatchObject({ codigo: 'jornadas_sin_repartir' });

    const anterior = dobles('bloquear', [{ ...pendiente, pendiente: 'sin_repartir_anterior' }]);
    await expect(exigirJornadasRepartidas(anterior, operador, { planilla })).resolves.toBeUndefined();
  });
});
