/**
 * PL-EMB-1, 3a: una devolución autorizada que no se va a usar se retira con otra persona, y una solicitud que quedó
 * vieja no se autoriza.
 */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  autorizarDevolver,
  codigoDe,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
} from './planilla-embargos-reintegro.soporte.js';
import { resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { empresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';

const entorno = usarEntornoApi();
const RUTA = '/api/planilla/autorizaciones-de-embargos';

describe('quitar una autorización sin usar', () => {
  it('con otra persona queda sin efecto y ya no se devuelve con ella', async () => {
    const base = await prepararEmbargoRetenido(entorno, 'Quitar autorizacion');
    const autorizacionId = await autorizarDevolver(base, '40.00');
    const cliente = base.cuenta.propietario;

    const pedido = await cliente.post(`${RUTA}/${autorizacionId}/quitar`, { motivo: 'Ya no se va a devolver' });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    expect((await resolverSolicitud(cliente, pedido.cuerpo.id)).estado).toBe(422);
    expect((await resolverSolicitud(base.autorizador, pedido.cuerpo.id)).estado).toBe(200);

    expect(codigoDe(await reintegrarEmbargo(base))).toBe('devolucion_sin_autorizar');
    const repetido = await cliente.post(`${RUTA}/${autorizacionId}/quitar`, { motivo: 'Ya no se va a devolver' });
    expect(codigoDe(repetido)).toBe('autorizacion_que_no_se_quita');
  });
});

describe('una solicitud que quedó vieja', () => {
  it('no se autoriza si el dato de antes ya cambió', async () => {
    const base = await empresaParaEmbargos(entorno, 'Solicitud vieja');
    const orden = (await base.registrar()).id;
    await base.registrar({ expediente: '01234-2026-00002' });
    await base.corregir(orden, { cuota: '40.00' });
    const [solicitud] = await base.pendientes(orden);
    await comoPropietario('update planilla.descuentos_programados set cuota = 90 where id = $1', [orden]);

    const respuesta = await base.autorizar(solicitud!.id);

    expect(codigoDe(respuesta)).toBe('autorizacion_desactualizada');
    expect((await base.ficha(orden)).cuota).toBe('90.00');
  });
});
