/** PL-EMB-2c: un embargo común ya aplicado que era una pensión de alimentos se corrige con dos personas (§43.19). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { codigoDe, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
const RESPALDO = { documentoDeRespaldo: 'Oficio 47-2026', motivo: 'El oficio siempre dijo que era pensión' };
const ALIMENTOS = {
  inicioSegunElOficio: 'no_lo_dice',
  alcanzaLoRetenido: 'no_lo_dice',
  traeAtrasos: 'no_los_ordena',
  alcanzaIndemnizacion: false,
};

const preparar = (nombre: string) => prepararEmbargoRetenido(entorno, nombre, { cuota: '5000.00' });
const ruta = (base: EmbargoRetenido, parte = '') => `${RUTA_DE_DESCUENTOS}/${base.embargoId}${parte}`;
const ficha = async (base: EmbargoRetenido) => (await base.cuenta.propietario.get(ruta(base))).cuerpo;
const corregir = (base: EmbargoRetenido, cambios: Record<string, unknown> = {}) =>
  base.cuenta.propietario.put(ruta(base, '/clase'), { ...RESPALDO, alimentos: ALIMENTOS, ...cambios });

async function pendiente(base: EmbargoRetenido): Promise<string> {
  const bandeja = await base.autorizador.get(`${BANDEJA}?estado=solicitada`);
  return (bandeja.cuerpo as Array<{ id: string; tipo: string }>).find(({ tipo }) => tipo === 'corregir_clase')!.id;
}

/** La autoriza otra persona, sobre lo que vio. */
async function autorizar(base: EmbargoRetenido, id: string) {
  const vista = await base.autorizador.get(`${BANDEJA}/${id}`);
  return base.autorizador.post(`${BANDEJA}/${id}/resolver`, {
    decision: 'autorizar',
    revisoElDocumento: true,
    huellaDeLoRevisado: vista.cuerpo.loRevisado.huellaDeLoRevisado as string,
  });
}

describe('un embargo común que era una pensión de alimentos', () => {
  let base: EmbargoRetenido;

  beforeAll(async () => {
    base = await preparar('Comun que era pension');
  });

  it('antes de pedirlo dice lo que faltó retener en cada período', async () => {
    const vista = await base.cuenta.propietario.get(ruta(base, '/clase?alcanzaIndemnizacion=false'));

    expect(vista.estado, JSON.stringify(vista.cuerpo)).toBe(200);
    const { lineas, total } = vista.cuerpo.faltante;
    expect(lineas).toHaveLength(1);
    expect(Number(lineas[0].leTocaba) / Number(lineas[0].retenido)).toBeCloseTo(50 / 35, 2);
    expect(total).toBe(lineas[0].falto);
  });

  it('queda por autorizar, rige lo de antes y quien lo pidió no lo autoriza', async () => {
    const pedida = await corregir(base);
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    expect(await ficha(base)).toMatchObject({ clase: 'embargo_comun' });

    const propia = await base.cuenta.propietario.post(`${BANDEJA}/${await pendiente(base)}/resolver`, {
      decision: 'autorizar',
      revisoElDocumento: true,
    });

    expect(propia.estado).toBeGreaterThanOrEqual(400);
    expect(await ficha(base)).toMatchObject({ clase: 'embargo_comun' });
  });

  it('autorizado es una pensión: nada de lo retenido se devuelve y queda quién lo pidió y autorizó', async () => {
    const autorizada = await autorizar(base, await pendiente(base));

    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    expect(await ficha(base)).toMatchObject({ clase: 'embargo_alimentos' });
    const deMas = await base.cuenta.propietario.get(ruta(base, '/retenido-de-mas'));
    expect(deMas.cuerpo.lineas).toEqual([]);
    const vista = await base.cuenta.propietario.get(ruta(base, '/clase'));
    expect(vista.cuerpo.cambios).toMatchObject([{ de: 'embargo_comun', a: 'embargo_alimentos' }]);
  });

  it('corregir la clase otra vez pide la aclaración del juzgado', async () => {
    const otraVez = await base.cuenta.propietario.put(ruta(base, '/clase'), RESPALDO);

    expect(codigoDe(otraVez)).toBe('clase_ya_corregida');
  });
});

describe('con otra orden de la misma persona', () => {
  it('no se autoriza si la orden se registró después de pedirlo, ni se pide otra vez', async () => {
    const base = await preparar('Pension con otra orden');
    expect((await corregir(base)).estado).toBe(200);
    const id = await pendiente(base);
    await crearDescuento(base.cuenta.propietario, embargoDe(base.escenario, { expediente: '01234-2026-00077' }));

    expect(codigoDe(await autorizar(base, id))).toBe('clase_con_otra_orden');
    expect(await ficha(base)).toMatchObject({ clase: 'embargo_comun' });
  });
});
