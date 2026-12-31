/**
 * FAC-LLEGA: «Ya me dieron la factura» de punta a punta. El recibo sigue siendo la compra; la factura va al libro y
 * saca el IVA del costo donde esté, sin otra deuda ni otra entrada a bodega; anularla lo deja como estaba.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { nitValido } from './soporte/escenario-de-documentos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararAgroservicio, type EscenarioDeAgroservicio } from './soporte/escenario-de-agroservicio.js';

const entorno = usarEntornoApi();
let a: EscenarioDeAgroservicio;

beforeAll(async () => {
  a = await prepararAgroservicio(entorno);
});

afterAll(() => {
  vi.useRealTimers();
});

const DOCUMENTOS = '/api/libro-de-compras/documentos';

const factura = (numero: string, fechaRecepcion = '2026-12-15', total = '560.00') => ({
  ...{ tipo: 'factura', tipoDte: 'FACT', serie: 'A', numero, autorizacionFel: randomUUID() },
  ...{ nitEmisor: nitValido(`77000${numero.slice(-2)}`), fechaEmision: '2026-12-10', fechaRecepcion, total },
  datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
});

const anotar = (reciboId: string, datos: ReturnType<typeof factura>, ensayo = false) =>
  a.propietario.post(`${DOCUMENTOS}/${reciboId}/factura?ensayo=${ensayo}`, datos);

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

async function mal(peticion: Promise<{ estado: number; cuerpo: any }>, codigo: string) {
  const { cuerpo } = await peticion;
  expect(cuerpo.error?.codigo, JSON.stringify(cuerpo)).toBe(codigo);
  return cuerpo.error.mensaje as string;
}

const anular = (documentoId: string) =>
  a.propietario.post(`${DOCUMENTOS}/${documentoId}/anular`, { causa: 'error_de_captura', motivo: 'Mal anotada' });

describe('la factura llega con la mercadería ya en bodega y en parte aplicada', () => {
  it('el ensayo dice lo que pasará sin guardar, al confirmar rebaja el costo y al anular lo devuelve', async () => {
    const antes = await a.saldos();
    const compra = await a.anotarRecibo('R-20261210', '560.00');
    await a.recibirCompra('560.00', '4');
    const recibido = await a.cambioDesde(antes);
    expect(recibido).toEqual({ inventario: 33_600, enProceso: 22_400, proveedores: -56_000 });
    await a.viajar('2026-12-15');

    const ensayo = await bien(anotar(compra.libroId, factura('F-10'), true));
    expect(ensayo.rebaja).toEqual({
      total: '60.00',
      enBodega: '36.00',
      yaUsado: '24.00',
      sinRecibir: '0.00',
      gasto: '0.00',
    });
    expect(await a.cambioDesde(antes)).toEqual(recibido);

    const { documento } = await bien(anotar(compra.libroId, factura('F-10')));
    expect(documento).toMatchObject({ muestraEnReportesSat: true, motivoSinCredito: null });
    expect(await a.cambioDesde(antes)).toEqual({
      inventario: 30_000,
      enProceso: 20_000,
      iva: 6_000,
      proveedores: -56_000,
    });
    expect(await a.existencia()).toMatchObject({ saldoCantidad: '6.0000', saldoValor: '300.00' });
    expect(await a.documento(compra)).toMatchObject({ total: '560.00', estado: 'pendiente' });
    expect((await a.consultar('/api/inventarios/por-recibir')).lineas).toEqual([]);
    expect(await a.porAsignar()).toMatchObject({ lineas: [] });
    expect((await a.consultar(`${DOCUMENTOS}?sinFactura=true`)).elementos).toEqual([]);

    const recibo = await a.consultar(`${DOCUMENTOS}/${compra.libroId}`);
    expect(recibo).toMatchObject({ puedeAnular: false, puedeEliminar: false, puedeAnotarFactura: false });
    expect(recibo.facturaDelRecibo.etiqueta).toBe('A-F-10');
    await mal(anular(compra.libroId), 'documento_con_factura_de_recibo');
    await mal(anotar(compra.libroId, factura('F-11')), 'recibo_ya_tiene_factura');
    await mal(a.propietario.delete(`${DOCUMENTOS}/${recibo.facturaDelRecibo.id}`), 'documento_con_factura_de_recibo');

    await bien(anular(recibo.facturaDelRecibo.id));
    expect(await a.cambioDesde(antes)).toEqual(recibido);
    expect(await a.existencia()).toMatchObject({ saldoValor: '336.00' });
    expect((await a.consultar(`${DOCUMENTOS}/${compra.libroId}`)).puedeAnotarFactura).toBe(true);
    expect(await a.hechosConError()).toEqual([]);
  });
});

describe('la factura llega antes que la mercadería', () => {
  it('no rebaja nada todavía y entra a bodega sin el IVA', async () => {
    await a.viajar('2026-12-20');
    const antes = await a.saldos();
    const compra = await a.anotarRecibo('R-20261211', '560.00');
    const mensaje = await mal(
      anotar(compra.libroId, factura('F-11', '2026-12-20', '627.20')),
      'total_distinto_del_recibo',
    );
    expect(mensaje).toContain('Q 560.00');

    const { rebaja } = await bien(anotar(compra.libroId, factura('F-11', '2026-12-20')));
    expect(rebaja).toMatchObject({ total: '60.00', sinRecibir: '60.00', enBodega: '0.00' });
    const { lineas } = await a.consultar('/api/inventarios/por-recibir');
    expect(lineas).toEqual([expect.objectContaining({ costo: '500.00' })]);
    await a.recibirCompra('500.00', '0');

    expect(await a.cambioDesde(antes)).toEqual({ inventario: 50_000, iva: 6_000, proveedores: -56_000 });
    const recibo = await a.consultar(`${DOCUMENTOS}/${compra.libroId}`);
    await mal(anular(recibo.facturaDelRecibo.id), 'costo_del_recibo_ocupado');
    expect(await a.hechosConError()).toEqual([]);
  });
});

describe('el proveedor es pequeño contribuyente: la factura no da crédito', () => {
  it('queda como respaldo del recibo sin mover ningún costo ni partida', async () => {
    await a.viajar('2026-12-22');
    const compra = await a.anotarRecibo('R-20261212', '560.00');
    const antes = await a.saldos();
    const datos = {
      ...factura('F-12', '2026-12-22'),
      ...{ tipo: 'factura_pequeno_contribuyente', tipoDte: 'FPEQ' },
      datosFiscalesDelProveedor: {
        ...{ regimenIva: 'pequeno_contribuyente', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
      },
    };

    const { rebaja } = await bien(anotar(compra.libroId, datos));

    expect(rebaja).toMatchObject({ total: '0.00' });
    expect(await a.cambioDesde(antes)).toEqual({});
    expect((await a.consultar(`${DOCUMENTOS}/${compra.libroId}`)).facturaDelRecibo).not.toBeNull();
  });
});
