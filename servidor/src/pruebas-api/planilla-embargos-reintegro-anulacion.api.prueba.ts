/**
 * PL-EMB-1, 3b (§43.7): lo autorizado se mide de nuevo al entregar; si mientras tanto se anula la planilla que retuvo el
 * dinero, ni se registra ni se paga. Y el finiquito que lleva la devolución se revisa al aprobarlo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import {
  MOTIVO_DE_DEVOLUCION,
  aprobar,
  aprobarSemana,
  autorizarDevolver,
  calcular,
  codigoDe,
  otraOrden,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const FIN = '2026-03-13';
let anulada: EmbargoRetenido;
let finiquito: EmbargoRetenido;

beforeAll(async () => {
  anulada = await prepararEmbargoRetenido(entorno, 'Anular retencion');
  finiquito = await prepararEmbargoRetenido(entorno, 'Finiquito devolucion');
});

const anularPlanilla = (base: EmbargoRetenido) =>
  base.aprobador.post(`${RUTA_DE_PLANILLAS}/${base.planillaId}/anular`, { motivo: MOTIVO_DE_DEVOLUCION });

describe('anular la planilla que retuvo lo autorizado', () => {
  it('deja sin efecto la medida: no se registra el reintegro', async () => {
    await autorizarDevolver(anulada, '40.00');
    const respuesta = await anularPlanilla(anulada);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);

    const reintegro = await reintegrarEmbargo(anulada);

    expect(codigoDe(reintegro)).toBe('autorizacion_desactualizada');
  });

  it('con el reintegro por pagar, la planilla ya no se anula', async () => {
    await finiquito.configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
    await autorizarDevolver(finiquito, '40.00');
    const registrado = await reintegrarEmbargo(finiquito, { forma: 'por_banco' });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);

    const respuesta = await anularPlanilla(finiquito);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    const limpio = await finiquito.cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${finiquito.embargoId}/reintegros/${registrado.cuerpo.id}/anular`,
      { motivo: MOTIVO_DE_DEVOLUCION },
    );
    expect(limpio.estado, JSON.stringify(limpio.cuerpo)).toBe(200);
  });
});

describe('el finiquito que lleva la devolución', () => {
  it('no se aprueba si otra orden ya alcanza ese dinero', async () => {
    await finiquito.configurar('planilla.descuentos.forma_de_reintegro', 'en_planilla');
    const { cuenta, escenario } = finiquito;
    await aprobarSemana(finiquito, 1);
    const terminado = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: FIN,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
    const liquidacion = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });
    expect(liquidacion.estado, JSON.stringify(liquidacion.cuerpo)).toBe(201);
    const registrado = await reintegrarEmbargo(finiquito);
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    await otraOrden(finiquito);
    const calculo = await calcular(finiquito, liquidacion.cuerpo.id);
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);

    const rechazo = await aprobar(finiquito, liquidacion.cuerpo.id);

    expect(codigoDe(rechazo), JSON.stringify(rechazo.cuerpo)).toBe('planilla_con_descuentos_por_revisar');
  });
});
