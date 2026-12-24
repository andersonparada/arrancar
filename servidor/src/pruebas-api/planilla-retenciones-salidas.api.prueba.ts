/** PL-EMB-1, paso 5a (§43.16 G, «5a, salidas»): terminar por error de registro y la entrega «No lo dice». */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { codigoDe, calcular } from './planilla-embargos-reintegro.soporte.js';
import { planillaConDias } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { prepararRetencion, type Retencion } from './planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
const MOTIVO = 'La orden se registró dos veces';
let base: Retencion;

beforeAll(async () => {
  base = await prepararRetencion(entorno, 'Salidas de retenciones');
});

const porError = (descuentoId: string, cambios: Record<string, unknown> = {}) =>
  base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/terminar`, {
    motivo: MOTIVO,
    porErrorDeRegistro: true,
    ...cambios,
  });

const pendiente = async (tipo: string) => {
  const bandeja = await base.cuenta.propietario.get(`${BANDEJA}?estado=solicitada`);
  return (bandeja.cuerpo as Array<{ id: string; tipo: string; retirarDejaFrenado: boolean }>).find(
    (solicitud) => solicitud.tipo === tipo,
  )!;
};

const resolver = (id: string, cuerpo: Record<string, unknown>) =>
  base.autorizador.post(`${BANDEJA}/${id}/resolver`, cuerpo);

const ficha = async (id: string) => (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo;

describe('terminar por error de registro', () => {
  it('no lleva resolución, nunca es directo y pide la casilla a la segunda persona', async () => {
    const conResolucion = await porError(base.embargoId, { resolucionId: base.linea.id });
    expect(codigoDe(conResolucion)).toBe('descuento_invalido');

    expect((await porError(base.embargoId)).estado).toBe(200);
    expect((await ficha(base.embargoId)).estado).toBe('vigente');
    const solicitud = await pendiente('terminar_por_error');
    expect(solicitud.retirarDejaFrenado).toBe(false);

    const semana = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 1 });
    const calculada = await calcular(base, semana);
    expect(JSON.stringify(calculada.cuerpo)).toContain('error_de_registro_por_autorizar');
    expect((await pendiente('terminar_por_error')).retirarDejaFrenado).toBe(true);
    await base.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${semana}/anular`, { motivo: 'Solo para la prueba' });

    expect(codigoDe(await resolver(solicitud.id, { decision: 'autorizar' }))).toBe('falta_revisar_el_documento');
    const autorizada = await resolver(solicitud.id, { decision: 'autorizar', revisoElDocumento: true });
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    expect((await ficha(base.embargoId)).estado).toBe('terminado');
  });

  it('una orden sin aplicar no se termina así: se anula', async () => {
    const nueva = await crearDescuento(
      base.cuenta.propietario,
      embargoDe(base.escenario, { expediente: '01234-2026-00077' }),
    );

    expect((await porError(nueva.id)).estado).not.toBe(200);
    expect((await ficha(nueva.id)).estado).toBe('vigente');
  });
});

describe('«No lo dice»', () => {
  it('se registra sin receptor y, sin aplicar, el cambio a un receptor es directo', async () => {
    const orden = await crearDescuento(
      base.cuenta.propietario,
      embargoDe(base.escenario, { expediente: '01234-2026-00088', entregaOrdenada: 'no_lo_dice' }),
    );

    expect((await ficha(orden.id)).orden).toMatchObject({ entregaOrdenada: 'no_lo_dice', receptorOrdenado: null });
    const cambiada = await base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${orden.id}/entrega`, {
      entregaOrdenada: 'al_juzgado',
      receptorOrdenado: 'Tesorería del juzgado',
      motivo: 'El juzgado aclaró a quién se entrega',
    });
    expect(cambiada.estado, JSON.stringify(cambiada.cuerpo)).toBe(200);
    expect((await ficha(orden.id)).orden.entregaOrdenada).toBe('al_juzgado');
  });
});

describe('cambiar la entrega de una orden aplicada que no decía a quién', () => {
  it('exige motivo, segunda persona y la casilla', async () => {
    const otra = await prepararRetencion(entorno, 'Entrega sin decir');
    await comoPropietario(
      `update planilla.ordenes_de_embargo set entrega_ordenada = 'no_lo_dice', receptor_ordenado = null
        where descuento_id = $1`,
      [otra.embargoId],
    );
    const cambiar = (motivo: string) =>
      otra.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${otra.embargoId}/entrega`, {
        entregaOrdenada: 'al_juzgado',
        receptorOrdenado: 'Tesorería del juzgado',
        motivo,
      });

    expect((await cambiar('')).estado).toBe(400);
    expect((await cambiar('El juzgado aclaró a quién se entrega')).estado).toBe(200);
    const bandeja = await otra.cuenta.propietario.get(`${BANDEJA}?estado=solicitada`);
    const [{ id }] = bandeja.cuerpo as [{ id: string }];
    const resolver = (cuerpo: Record<string, unknown>) =>
      otra.autorizador.post(`${BANDEJA}/${id}/resolver`, { decision: 'autorizar', ...cuerpo });
    expect(codigoDe(await resolver({}))).toBe('entrega_sin_resolucion');
    const autorizada = await resolver({ revisoElDocumento: true });
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
  });
});
