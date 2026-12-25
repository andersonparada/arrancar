/** PL-EMB-1, paso 5b (§43.16 G): una pensión que se reduce a mitad de un período ya aprobado. */
import { describe, expect, it } from 'vitest';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { prepararEmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const RUTA = '/api/planilla/retenciones';

describe('una reducción a mitad de un período ya aprobado', () => {
  it('unos alimentos que bajan de Q1,000 a Q800 dejan la línea entera frenada y urgente', async () => {
    const reducida = await prepararEmbargoRetenido(entorno, 'Reduccion de alimentos', {
      clase: 'embargo_alimentos',
      cuota: '1000.00',
    });
    const { propietario } = reducida.cuenta;
    const resolucionId = await registrarLevantamiento(propietario, reducida.embargoId, {
      tipo: 'reduccion_o_aclaracion',
      destinoDeLoRetenido: null,
      firmeza: null,
      recibidaEl: '2026-03-04',
      fecha: '2026-03-03',
      dejaDeRetenerDesde: '2026-03-04',
    });
    await propietario.post(`${RUTA_DE_DESCUENTOS}/${reducida.embargoId}/terminar`, {
      motivo: 'El juzgado redujo la pensión',
      resolucionId,
    });

    const [linea] = (await propietario.get(RUTA)).cuerpo.lineas;

    expect(linea).toMatchObject({ situacion: 'tras_el_cese', urgente: true, sinDisputa: { monto: '0.00' } });
    expect(linea.enDisputa).toBe(linea.retenido);
  });
});
