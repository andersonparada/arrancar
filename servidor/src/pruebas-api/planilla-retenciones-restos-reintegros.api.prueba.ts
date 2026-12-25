/** PL-EMB-1 (§43.16 G): el reintegro que Bancos deshace sin inverso, la devolución repetida y el retiro que avisa. */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, planillaConDias } from './planilla-descuentos.soporte.js';
import {
  autorizarDevolver,
  calcular,
  otraOrden,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
} from './planilla-embargos-reintegro.soporte.js';
import { prepararRetencion } from './planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();

describe('devolver un embargo, anular el reintegro y volver a registrarlo', () => {
  it('la misma autorización sigue sirviendo, y sin inverso la anulación queda el día del pago', async () => {
    const base = await prepararEmbargoRetenido(entorno, 'Devolución repetida');
    await base.configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
    await base.configurar('bancos.anulaciones.misma_fecha', true);
    await autorizarDevolver(base, '40.00');
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());
    const porBanco = { forma: 'transferencia', cuentaBancariaId: base.cuentaBancariaId, fecha: hoy };
    const primero = await reintegrarEmbargo(base, porBanco);
    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(201);

    const anulado = await base.cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${base.embargoId}/reintegros/${primero.cuerpo.id}/anular`,
      { motivo: 'Se anotó la cuenta equivocada' },
    );

    expect(anulado.cuerpo, JSON.stringify(anulado.cuerpo)).toMatchObject({ fechaDeAnulacion: hoy });
    const segundo = await reintegrarEmbargo(base, porBanco);
    expect(segundo.estado, JSON.stringify(segundo.cuerpo)).toBe(201);
  });
});

describe('retirar la anulación pedida de una orden que ya frenó algo', () => {
  it('avisa que retirarla deja frenado lo calculado mientras estaba pedida', async () => {
    const base = await prepararRetencion(entorno, 'Retirar la anulación');
    const doble = await otraOrden(base);
    const pedida = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${doble.id}/anular`, {
      motivo: 'La orden se registró dos veces',
    });
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    const solicitud = async () => {
      const bandeja = await base.cuenta.propietario.get('/api/planilla/autorizaciones-de-embargos?estado=solicitada');
      return (bandeja.cuerpo as Array<{ tipo: string; retirarDejaFrenado: boolean }>)[0];
    };
    expect(await solicitud()).toMatchObject({ tipo: 'anular', retirarDejaFrenado: false });

    const semana = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 1 });
    await calcular(base, semana);

    expect(await solicitud()).toMatchObject({ retirarDejaFrenado: true });
  });
});
