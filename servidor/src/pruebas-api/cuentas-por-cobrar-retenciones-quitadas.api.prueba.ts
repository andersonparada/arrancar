/**
 * CXC-5: quitar una retención ya aplicada. La factura vuelve a deber y la retención vuelve a estar pendiente en Libro de
 * ventas, también con constancia y en un recibo vigente; nunca la única línea de un recibo de solo retenciones.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import {
  hacerAgenteElCliente,
  RUTA_CONSTANCIAS,
  RUTA_RETENCIONES,
} from './soporte/escenario-de-retenciones-de-venta.js';
import { RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO } from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
const ISR = `/api/libro-de-ventas/isr-mensual/${HOY.slice(0, 7)}`;
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'retencionesquitadas');
  await configurarEmpresa(e.escenario.cuenta, {
    regimenIsr: 'opcional_simplificado',
    agenteDeRetencionIva: 'ninguno',
  });
  await hacerAgenteElCliente(e.escenario, { retieneIsr: true });
});

async function cobrar(cuerpo: Record<string, unknown>) {
  const cobro = await e.cobrar(cuerpo);
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  return cobro.cuerpo;
}

const conCheque = (cargoId: string, monto: string, retencionId: string) => ({
  forma: 'deposito',
  medio: 'cheque',
  monto,
  referencia: 'Cheque 901',
  cuentaBancariaId: e.cuentaBancariaId,
  aplicaciones: [{ cargoId, monto }],
  retenciones: [{ retencionId }],
});

const soloRetenciones = (retencionId: string) => ({ forma: 'solo_retenciones', retenciones: [{ retencionId }] });

/** Una factura de Q11,200 pagada con un cheque de Q10,700 y la retención de ISR de Q500. */
async function facturaPagada() {
  const factura = await e.facturar('11200.00');
  const retencion = factura.retencion!;
  expect(retencion.monto).toBe('500.00');
  const cobro = await cobrar(conCheque(factura.id, '10700.00', retencion.id));
  return { factura, retencion, cobro, aplicada: cobro.retenciones[0].id as string };
}

const quitar = (retencionAplicadaId: string) =>
  e.propietario.post(`${RUTA}/retenciones-de-cobros/${retencionAplicadaId}/quitar`, { motivo: 'No retuvo' });

const enElLibro = async (id: string) => {
  const { cuerpo } = await e.propietario.get(`${RUTA_LIBRO}/${id}`);
  return (cuerpo.documento ?? cuerpo) as { procesado: boolean };
};

describe('cheque rechazado y retención que el cliente no va a practicar', () => {
  it('la factura sigue procesada hasta quitarla; luego se anula en el libro y se cobra completa', async () => {
    const { factura, retencion, cobro, aplicada } = await facturaPagada();

    const rechazo = await e.propietario.post(`${RUTA}/cobros/${cobro.id}/rechazar`, { motivo: 'Sin fondos' });
    expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBe(200);
    expect((await enElLibro(factura.libro)).procesado).toBe(true);
    const anular = await e.propietario.post(`${RUTA_LIBRO}/${factura.libro}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Error',
    });
    expect(anular.estado, JSON.stringify(anular.cuerpo)).toBe(422);
    expect((await e.propietario.post(`${ISR}/pagado`, {})).estado).toBe(201);

    const quitada = await quitar(aplicada);

    expect(quitada.estado, JSON.stringify(quitada.cuerpo)).toBe(200);
    expect(JSON.stringify(quitada.cuerpo)).toContain('Anule la retención en Libro de ventas');
    expect((await e.documento(factura.id)).saldo).toBe('11200.00');
    expect((await enElLibro(factura.libro)).procesado).toBe(false);
    expect((await quitar(aplicada)).cuerpo.error.codigo).toBe('retencion_no_vigente');
    const [rastro] = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where recurso = 'cuentas-por-cobrar.retenciones-aplicadas'
       and accion = 'quitar' and registro_id = $1`,
      [aplicada],
    );
    expect(rastro?.motivo).toBe('No retuvo');

    const baja = await e.propietario.post(`${RUTA_RETENCIONES}/${retencion.id}/anular`, { motivo: 'No retuvo' });
    expect(baja.estado, JSON.stringify(baja.cuerpo)).toBeLessThan(300);
    const isr = (await e.propietario.get(ISR)).cuerpo;
    expect(isr.filas[0]).toMatchObject({ clasificacion: 'pago_directo' });
    expect(isr.avisos).toContain('Falta pagar: una factura que contaba con retención ahora es de pago directo.');
    const completo = await cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '11200.00',
      cuentaBancariaId: e.cuentaBancariaId,
      aplicaciones: [{ cargoId: factura.id, monto: '11200.00' }],
    });
    expect(completo).toMatchObject({ aplicado: '11200.00', saldoAFavor: '0.00' });
  });
});

describe('quitar y volver a aplicar', () => {
  it('con constancia se quita y se aplica en otro recibo una sola vez; la constancia no cambia', async () => {
    const { factura, retencion, aplicada } = await facturaPagada();
    const constancia = await e.propietario.post(RUTA_CONSTANCIAS, {
      clienteId: e.clienteId,
      impuesto: 'isr',
      numero: 'ISR-1',
      fecha: HOY,
      total: '500.00',
      retencionIds: [retencion.id],
    });
    expect(constancia.estado, JSON.stringify(constancia.cuerpo)).toBe(201);

    expect((await quitar(aplicada)).estado).toBe(200);
    await cobrar(soloRetenciones(retencion.id));

    expect((await e.documento(factura.id)).saldo).toBe('0.00');
    expect((await e.cobrar(soloRetenciones(retencion.id))).cuerpo.error.codigo).toBe('retencion_no_disponible');
    const [fila] = await comoPropietario<{ constancia: string }>(
      'select constancia_id as constancia from libro_de_ventas.retenciones_recibidas where id = $1',
      [retencion.id],
    );
    expect(fila?.constancia).not.toBeNull();
  });

  it('en un recibo vigente no cambia la reimpresión ni los saldos de fechas anteriores', async () => {
    const { factura, cobro, aplicada } = await facturaPagada();
    await comoPropietario(
      `update cuentas_por_cobrar.documentos set fecha_emision = (now() at time zone 'America/Guatemala')::date - 5 where id = $1`,
      [factura.id],
    );
    await comoPropietario(
      `update cuentas_por_cobrar.cobros set fecha = (now() at time zone 'America/Guatemala')::date - 3 where id = $1`,
      [cobro.id],
    );
    const [dia] = await comoPropietario<{ ayer: string }>(
      `select ((now() at time zone 'America/Guatemala')::date - 1)::text as ayer`,
      [],
    );
    const leer = async () => ({
      recibo: (await e.propietario.get(`${RUTA}/cobros/${cobro.id}/recibo`)).cuerpo,
      saldos: (await e.propietario.get(`${RUTA}/clientes/${e.clienteId}/saldos?corte=${dia!.ayer}`)).cuerpo,
    });
    const antes = await leer();

    expect((await quitar(aplicada)).estado).toBe(200);

    expect(await leer()).toEqual(antes);
    expect((await e.documento(factura.id)).saldo).toBe('500.00');
  });

  it('no quita la única línea de un recibo de solo retenciones', async () => {
    const factura = await e.facturar('11200.00');
    const cobro = await cobrar(soloRetenciones(factura.retencion!.id));

    const respuesta = await quitar(cobro.retenciones[0].id);

    expect(respuesta.cuerpo.error.codigo).toBe('ultima_retencion_de_su_recibo');
  });
});
