/**
 * CXC-1s (§24.10-L6): al anular una factura ingresada desde «Clientes sin auxiliar», lo que ya se le cobró queda a
 * favor del cliente, cada aplicación con su rastro; lo que no se puede soltar solo impide anular.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { porCobrar, RUTA, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';

const s = usarEscenarioSinAuxiliar('sinauxanula');
const { facturar, ingresar, enCartera, anular, propietario } = s;

beforeAll(s.preparar);

async function ingresada(numero: string) {
  const id = await facturar(numero, [porCobrar('1120.00')]);
  await ingresar(id);
  const [cargo] = await enCartera(id);
  return { id, cargo: cargo as { id: string } };
}

const auditadas = (registroId: string, recurso = 'cuentas-por-cobrar.aplicaciones') =>
  comoPropietario(
    `select a.accion from core.auditoria a
     join cuentas_por_cobrar.aplicaciones_de_cobros x on x.id::text = a.registro_id::text
     where a.recurso = $2 and x.cargo_id = $1`,
    [registroId, recurso],
  );

describe('anular una factura ingresada y cobrada', () => {
  it('deja lo cobrado a favor, con su rastro, y lo dice al terminar', async () => {
    const { id, cargo } = await ingresada('A1');
    const cobro = await s.cobrar(cargo.id, '500.00');

    const respuesta = await anular(id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.quedoDineroAFavor).toBe(true);
    expect(respuesta.cuerpo.avisos).toContain(
      'Quedaron Q500.00 a favor de Distribuidora Quiroa: aplíquelos a otra factura o devuélvalos.',
    );
    expect((await propietario().get(`${RUTA}/cobros/${cobro.id}`)).cuerpo.saldoAFavor).toBe('500.00');
    expect(await auditadas(cargo.id)).toEqual([{ accion: 'quitar' }]);
  });

  it('el cobro y la anulación a la vez: el cargo queda anulado y la aplicación se suelta una sola vez', async () => {
    const { id, cargo } = await ingresada('A2');
    const cobro = await s.cobrar(cargo.id, '300.00');

    const [anulacion, anulacionDelCobro] = await Promise.all([
      anular(id),
      propietario().post(`${RUTA}/cobros/${cobro.id}/anular`, { motivo: 'Prueba de concurrencia' }),
    ]);

    // Si la base elige a uno como víctima de un abrazo mortal, se repite; nunca quedan los dos a medias.
    const final = anulacion.estado === 200 ? anulacion : await anular(id);
    expect(final.estado, JSON.stringify(final.cuerpo)).toBe(200);
    expect(await enCartera(id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
    const vigentes = await comoPropietario(
      'select 1 from cuentas_por_cobrar.aplicaciones_de_cobros where cargo_id = $1 and vigente',
      [cargo.id],
    );
    expect(vigentes).toEqual([]);
    expect((await auditadas(cargo.id)).length).toBeLessThanOrEqual(1);
    expect([200, 409, 422]).toContain(anulacionDelCobro.estado);
  });

  it('una retención descontada en un cobro impide anular y no se suelta nada', async () => {
    const { id, cargo } = await ingresada('A3');
    const retencion = await propietario().post('/api/libro-de-ventas/retenciones', {
      documentoId: id,
      regla: 'iva_sector_publico',
      base: '1000.00',
      monto: '100.00',
    });
    await s.cobrar(cargo.id, '200.00', { retenciones: [{ retencionId: retencion.cuerpo.resultado.id }] });

    const respuesta = await anular(id);

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('cargo_con_movimientos');
    expect(await enCartera(id)).toEqual([expect.objectContaining({ estado: 'vigente' })]);
    expect(await auditadas(cargo.id)).toEqual([]);
  });
});
