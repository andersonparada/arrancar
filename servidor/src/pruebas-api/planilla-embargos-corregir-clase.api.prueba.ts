/** PL-EMB-2b: unos alimentos que eran un embargo común se corrigen enteros, con dos personas. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { codigoDe, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
const RESPALDO = { documentoDeRespaldo: 'Oficio 46-2026', motivo: 'El oficio es de un embargo común' };

let base: EmbargoRetenido;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Corregir la clase', { clase: 'embargo_alimentos', cuota: '5000.00' });
});

const ficha = async () => (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}`)).cuerpo;

describe('corregir la clase de unos alimentos', () => {
  it('queda por autorizar y, autorizada, es un embargo común sin nada propio de alimentos', async () => {
    const pedida = await base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/clase`, RESPALDO);
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    expect(await ficha()).toMatchObject({ clase: 'embargo_alimentos', cuota: '5000.00' });
    const bandeja = await base.autorizador.get(`${BANDEJA}?estado=solicitada`);
    const id = (bandeja.cuerpo as Array<{ id: string; tipo: string }>).find(
      ({ tipo }) => tipo === 'corregir_clase',
    )!.id;
    const resolver = (cuerpo: Record<string, unknown>) =>
      base.autorizador.post(`${BANDEJA}/${id}/resolver`, { decision: 'autorizar', ...cuerpo });

    const vista = await base.autorizador.get(`${BANDEJA}/${id}`);
    const huellaDeLoRevisado = vista.cuerpo.loRevisado.huellaDeLoRevisado as string;
    expect(codigoDe(await resolver({ huellaDeLoRevisado }))).toBe('falta_revisar_el_documento');
    const autorizada = await resolver({ revisoElDocumento: true, huellaDeLoRevisado });

    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    expect(await ficha()).toMatchObject({ clase: 'embargo_comun', alcanzaIndemnizacion: false });
  });

  it('lo que pasaba del límite del común se puede devolver: de la mitad de la base le tocaba el 35 %', async () => {
    const respuesta = await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/retenido-de-mas`);

    const [linea] = respuesta.cuerpo.lineas as Array<{ retenido: string; correcto: string }>;
    expect(Number(linea!.correcto) / Number(linea!.retenido)).toBeCloseTo(0.7, 3);
  });

  it('sin decir lo que dice el oficio de alimentos no se corrige un común', async () => {
    const respuesta = await base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/clase`, RESPALDO);

    expect(codigoDe(respuesta)).toBe('cambio_de_la_orden_invalido');
  });
});
