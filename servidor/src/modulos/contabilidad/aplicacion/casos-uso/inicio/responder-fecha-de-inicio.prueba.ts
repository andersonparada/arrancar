import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';
import { ResponderFechaDeInicio } from './responder-fecha-de-inicio.js';

const operador = { cuentaId: 'c', empresaId: 'e', usuarioId: 'u' } as unknown as Operador;
const conInicio = (fecha: string | null, armadaEn: Date | null = null) =>
  new ResponderFechaDeInicio({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    inicios: { obtener: async () => (fecha ? { fecha, armadaEn } : null) } as unknown as RepositorioInicios,
  });

describe('ResponderFechaDeInicio', () => {
  it('dice la fecha de inicio de la contabilidad de la empresa', async () => {
    expect(await conInicio('2026-01-01').ejecutar(operador)).toEqual({ fecha: '2026-01-01' });
  });

  it('con las aperturas armadas, dice también cuándo se armaron', async () => {
    const armada = new Date('2026-01-20T15:00:00.000Z');

    expect(await conInicio('2026-01-01', armada).ejecutar(operador)).toEqual({
      fecha: '2026-01-01',
      aperturaArmadaEn: '2026-01-20T15:00:00.000Z',
    });
  });

  it('sin inicio responde null', async () => {
    expect(await conInicio(null).ejecutar(operador)).toBeNull();
  });
});
