/**
 * PL-EMB-1: corregir una orden rellenada (sin fecha del oficio) que compite con otra. La recepción nueva queda por
 * autorizar y la fecha del oficio posterior a la que rige todavía no se guarda: la orden sigue sin completar.
 */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { avisosDe } from './planilla-embargos-correcciones.soporte.js';
import { dejarComoRellenada, empresasDeOficio, filaDeLaOrden } from './planilla-embargos-oficio.soporte.js';

const entorno = usarEntornoApi();
const empresa = empresasDeOficio(entorno, 'Corregir rellenada');

describe('corregir a la vez la recepción y la fecha del oficio de una orden rellenada', () => {
  it('guarda lo demás, avisa, deja la solicitud y la orden sigue por completar', async () => {
    const { registrar, corregir, pendientes } = await empresa();
    const recibida = { fechaDeNotificacion: '2026-02-01' };
    const { id } = await registrar(recibida);
    await registrar({ expediente: '01234-2026-00002', ...recibida });
    await dejarComoRellenada(id);

    const respuesta = await corregir(id, { fechaDeNotificacion: '2026-02-10', oficioFecha: '2026-02-05' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(avisosDe(respuesta)).toEqual(
      expect.arrayContaining(['queda_por_autorizar', 'fecha_del_oficio_por_corregir']),
    );
    expect((await pendientes(id)).map((solicitud) => solicitud.tipo)).toContain('corregir_recepcion');
    expect(await filaDeLaOrden(id)).toMatchObject({
      oficio_numero: 'O-2026-15',
      oficio_fecha: null,
      por_completar: true,
    });
  });
});
