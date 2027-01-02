/** D1-i: «Registrar su factura» en la ficha de una venta ya anotada, contra PostgreSQL real. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { prepararFacturaDelDia, type EscenarioDelDia } from './ventas-del-dia.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDelDia;

beforeAll(async () => {
  e = await prepararFacturaDelDia(entorno, 'registrarsufactura');
});

const ruta = (ventaId: string) => `/api/${P}/ventas/${ventaId}/registrar-factura`;

const suFactura = (numero: string) => ({
  ...{ tipoDte: 'FPEQ', serie: 'SU', numero, autorizacion: randomUUID(), fechaDeEmision: HOY },
});

const documentosDe = (ventaId: string) =>
  comoPropietario<{ total: string; cliente_id: string | null; destino: string | null }>(
    `select d.total, d.cliente_id, d.destino from cuentas_por_cobrar.regularizacion_ventas rv
     join cuentas_por_cobrar.regularizaciones r on r.id = rv.regularizacion_id
     join libro_de_ventas.documentos d on d.id = r.documento_de_libro_id
     where rv.venta_id = $1 and rv.vigente`,
    [ventaId],
  );

const marcarPartidaEn = (autorizacion: string, dia: string) =>
  comoPropietario('update libro_de_ventas.documentos set partida_en = $2 where autorizacion_fel = $1', [
    autorizacion,
    dia,
  ]);

describe('«Registrar su factura»', () => {
  it('anota en el Libro la factura de una venta sin cliente, por su total, y reenviarla responde lo mismo', async () => {
    const venta = await e.venta('20.00');
    const factura = suFactura('1');
    const antes = await e.dueno.get(`/api/${P}/ventas/${venta.id}`);

    const registrada = await e.dueno.post(ruta(venta.id), { ...factura, total: '999.00' });
    const reenviada = await e.dueno.post(ruta(venta.id), factura);
    const otra = await e.dueno.post(ruta(venta.id), suFactura('2'));

    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    expect(antes.cuerpo.suFactura).toEqual({ entregadaEl: HOY });
    expect(registrada.cuerpo.suFactura).toBeNull();
    expect(registrada.cuerpo.facturaLigada).toMatchObject({ numero: '1', delDia: false });
    expect(reenviada.estado, JSON.stringify(reenviada.cuerpo)).toBe(201);
    expect(otra.estado).toBeGreaterThanOrEqual(400);
    expect(await documentosDe(venta.id)).toEqual([{ total: '20.00', cliente_id: null, destino: null }]);
  });

  it('la ficha de la venta dice que se registró con su mes ya cerrado', async () => {
    const venta = await e.venta('20.00');
    const factura = suFactura('6');
    await e.dueno.post(ruta(venta.id), factura);
    await marcarPartidaEn(factura.autorizacion, '2030-01-01');

    const { cuerpo } = await e.dueno.get(`/api/${P}/ventas/${venta.id}`);

    expect(cuerpo.facturaLigada.partidaEn).toBe('2030-01-01');
  });

  it('en una venta fiada la deuda pasa a la factura', async () => {
    const venta = await e.venta('20.00', { clienteId: e.sinNit, condicion: 'credito', pagos: [] });

    const registrada = await e.dueno.post(ruta(venta.id), suFactura('3'));

    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    expect(await documentosDe(venta.id)).toMatchObject([{ destino: 'cuentas-por-cobrar', cliente_id: e.sinNit }]);
  });

  it('exige su permiso y ofrece los tipos de factura a quien lo tiene', async () => {
    const venta = await e.venta('20.00');

    const sinPermiso = await e.sinTranscribir.post(ruta(venta.id), suFactura('4'));
    const inexistente = await e.dueno.post(ruta(randomUUID()), suFactura('5'));
    const tipos = await e.dueno.get(`/api/${P}/ventas/${venta.id}/tipos-de-factura?fecha=${HOY}`);

    const deNadie = await e.dueno.get(`/api/${P}/ventas/${randomUUID()}/tipos-de-factura?fecha=${HOY}`);

    expect([sinPermiso.estado, inexistente.estado, deNadie.estado]).toEqual([403, 404, 404]);
    expect(tipos.cuerpo.ofrecidos, JSON.stringify(tipos.cuerpo)).toContain('FPEQ');
  });
});
