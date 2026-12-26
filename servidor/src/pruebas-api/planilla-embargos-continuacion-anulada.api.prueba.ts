/** PL-EMB-2: una continuación anulada no cierra la cadena, y la que rige no compite con la que continúa. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { continuar, terminarPorReduccion } from './planilla-embargos-continuacion.soporte.js';
import { aprobarSemana, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';

const entorno = usarEntornoApi();

describe('una continuación mal registrada', () => {
  let base: EmbargoRetenido;

  beforeAll(async () => {
    base = await prepararEmbargoRetenido(entorno, 'Continuar otra vez', { cuota: '100000.00' });
    await terminarPorReduccion(base);
  });

  it('anulada, la anterior puede volver a continuarse y la nueva no compite con ella', async () => {
    const mala = await continuar(base, { cuota: '500.00' });
    const anulada = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${mala.cuerpo.id}/anular`, {
      motivo: 'Se escribió mal la cifra',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    const buena = await continuar(base, { cuota: '100.00' });

    expect(buena.estado, JSON.stringify(buena.cuerpo)).toBe(201);
    await aprobarSemana(base, 1);
    const { lineas } = (await base.cuenta.propietario.get('/api/planilla/retenciones')).cuerpo;
    const suya = lineas.find((linea: { descuentoId: string }) => linea.descuentoId === buena.cuerpo.id);
    expect(suya).toMatchObject({ retenido: '100.00', enDisputa: '0.00' });
  });
});
