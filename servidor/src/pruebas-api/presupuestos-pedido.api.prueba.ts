/** ORD-C6: lo pedido en Presupuestos y en «Dinero por mes», contado una sola vez, y el aviso al pedir de más. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { facturasDeOrdenes, FACTURAS, ORDENES } from './soporte/escenario-de-facturas-de-ordenes.js';
import { bien } from './soporte/escenario-de-ligas.js';
import { anotar } from './soporte/escenario-de-por-facturar.js';
import {
  lineaDeInventario,
  prepararRecepciones,
  registrarDocumento,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import { presupuestoContraReal, RUTA_DE_PRESUPUESTOS } from './soporte/presupuesto-contra-real.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let sinOrdenes: EscenarioDeRecepciones;
const { propietario, lineaDeBodega, lineaDeServicio, ordenEnviada, recibido, parte, cuerpoDe, ligar } =
  facturasDeOrdenes(() => e);
const plan = presupuestoContraReal(() => e);
const ESTE_MES = primerDiaDelMes(0);

beforeAll(async () => {
  const modulos = ['compras', 'bancos', 'cuentas-por-pagar', 'presupuestos'];
  e = await prepararRecepciones(entorno, 'pedidopresupuesto', modulos);
  sinOrdenes = await prepararRecepciones(entorno, 'pedidosinordenes', ['presupuestos']);
});

/** Un concepto propio con su rubro y Q`monto` presupuestados este mes, en un presupuesto nuevo. */
async function rubroConPlan(mide: 'compra' | 'gasto', monto: string) {
  const conceptoId = await plan.concepto();
  const rubroId = await plan.rubro({ mide, conceptoIds: [conceptoId] });
  const presupuestoId = await plan.presupuesto(ESTE_MES, [{ rubroId, mes: ESTE_MES, monto }]);
  const fila = async () => {
    const { real, pedido, disponible } = (await plan.fila(presupuestoId, rubroId)) as Record<string, any>;
    return { real, pedido, disponible };
  };
  return { conceptoId, rubroId, presupuestoId, fila };
}

/** Una factura de bodega del concepto, fechada al principio del mes: ya estaba antes de las órdenes. */
const yaComprado = (conceptoId: string, total: string, esInventario = true) =>
  registrarDocumento(e, {
    fechaEmision: ESTE_MES,
    lineas: [lineaDeInventario(e, total, { conceptoId, esInventario })],
  });

const facturaDe = (conceptoId: string, total: string, esInventario = true) =>
  registrarDocumento(e, { lineas: [lineaDeInventario(e, total, { conceptoId, esInventario })] });

const cajas = (conceptoId: string, cambios: Record<string, unknown> = {}) =>
  lineaDeBodega({ conceptoId, cantidad: '2000', precioUnitario: '25', precioConIva: false, ...cambios });

const liga = async (orden: Record<string, any>, factura: { documentoId: string; lineaIds: string[] }, datos: object) =>
  bien(ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, datos as Record<string, unknown>)])));

describe('lo pedido contra el presupuesto', () => {
  // Va primero: el aviso mira toda la empresa y las demás pruebas dejan entregas y facturas sin ligar.
  it('una factura sin ligar de lo mismo se avisa como posible repetido', async () => {
    const { conceptoId, presupuestoId } = await rubroConPlan('gasto', '10000');
    await ordenEnviada({ ...lineaDeServicio(), conceptoId });
    const avisos = async () => (await plan.reporte(presupuestoId)).avisos as string[];
    expect(await avisos()).not.toContain('posible_repetido');

    await facturaDe(conceptoId, '560.00', false);
    expect(await avisos()).toContain('posible_repetido');
  });

  it('cada caja cuenta una vez entre pedido, recibido y facturado (el ejemplo a mano del diseño)', async () => {
    const { conceptoId, presupuestoId, fila } = await rubroConPlan('compra', '60000');
    await yaComprado(conceptoId, '4480.00');
    const orden = await ordenEnviada(cajas(conceptoId));
    expect(await fila()).toEqual({ real: '4000.00', pedido: '50000.00', disponible: '6000.00' });
    const excel = await propietario().get(`${RUTA_DE_PRESUPUESTOS}/${presupuestoId}/contra-real/exportar`);
    expect(excel.estado).toBe(200);

    await recibido(orden, '1200');
    expect(await fila()).toEqual({ real: '34000.00', pedido: '20000.00', disponible: '6000.00' });

    await liga(orden, await facturaDe(conceptoId, '34272.00'), { cantidad: '1200' });
    expect(await fila()).toEqual({ real: '34600.00', pedido: '20000.00', disponible: '5400.00' });

    await recibido(orden, '780');
    expect(await fila()).toEqual({ real: '54100.00', pedido: '500.00', disponible: '5400.00' });

    const { revision } = (await propietario().get(`${ORDENES}/${orden.id}`)).cuerpo;
    await bien(propietario().post(`${ORDENES}/${orden.id}/cerrar`, { revision, motivo: 'Ya no llegan' }));
    expect(await fila()).toEqual({ real: '54100.00', pedido: '0.00', disponible: '5900.00' });
  });

  it('si la factura llegó antes que la mercadería, lo recibido después no se cuenta otra vez', async () => {
    const { conceptoId, fila } = await rubroConPlan('compra', '20000');
    const orden = await ordenEnviada(lineaDeBodega({ conceptoId }));
    const factura = await facturaDe(conceptoId, '11200.00');
    const { ligaId } = await liga(orden, factura, { cantidad: '40' });
    const esperado = { real: '10000.00', pedido: '0.00', disponible: '10000.00' };
    expect(await fila()).toEqual(esperado);

    await recibido(orden, '25');
    expect(await fila()).toEqual(esperado);

    await bien(
      propietario().post(`${FACTURAS}/ligas/${ligaId}/bodega`, {
        claveDeIdempotencia: crypto.randomUUID(),
        motivoDeLaDiferencia: null,
      }),
    );
    expect(await fila()).toEqual(esperado);
  });

  it('un servicio sigue pedido aunque esté dado por recibido, hasta que lo facturan', async () => {
    const { conceptoId, fila } = await rubroConPlan('gasto', '10000');
    await yaComprado(conceptoId, '3360.00', false);
    const orden = await ordenEnviada({ ...lineaDeServicio(), conceptoId, precioUnitario: '4480' });
    const pedido = { real: '3000.00', pedido: '4000.00', disponible: '3000.00' };
    expect(await fila()).toEqual(pedido);

    await recibido(orden, '1');
    expect(await fila()).toEqual(pedido);

    await liga(orden, await facturaDe(conceptoId, '4704.00', false), { cantidad: '1' });
    expect(await fila()).toEqual({ real: '7200.00', pedido: '0.00', disponible: '2800.00' });
  });
});

describe('el aviso al pedir por encima del presupuesto', () => {
  const avisos = async (ordenId: string, quien = propietario()) =>
    (await quien.get(`${ORDENES}/${ordenId}/presupuesto`)).cuerpo.avisos as string[];

  it('avisa antes y después de enviar, sin impedir; el monto solo lo ve quien ve presupuestos', async () => {
    const { conceptoId, presupuestoId } = await rubroConPlan('compra', '40000');
    await bien(propietario().post(`${RUTA_DE_PRESUPUESTOS}/${presupuestoId}/aprobar`, {}));
    const cuerpo = { proveedorId: e.proveedorId, fecha: ESTE_MES, lineas: [cajas(conceptoId)] };
    const borrador = await bien(propietario().post(ORDENES, cuerpo));
    expect(await avisos(borrador.id)).toEqual([expect.stringMatching(/se pasa por Q 10,000.00/)]);

    await bien(propietario().post(`${ORDENES}/${borrador.id}/enviar`, { revision: 1 }));
    expect(await avisos(borrador.id)).toEqual([expect.stringMatching(/está pasado por Q 10,000.00/)]);

    const comprador = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Persona', apellidos: 'Compradora' },
      permisos: ['compras.ordenes.ver', 'compras.ordenes.ver-precios'],
    });
    const suyos = await avisos(borrador.id, comprador);
    expect(suyos).toEqual([expect.stringMatching(/está pasado, contando lo pedido/)]);
  });
});

describe('dinero por mes', () => {
  it('la orden consume lo previsto, suma su pago con IVA y lo recibido sin factura va aparte', async () => {
    const dinero = async () => (await propietario().get('/api/presupuestos/dinero?meses=3')).cuerpo;
    const deOrigen = (reporte: Record<string, any>, origen: string) =>
      (reporte.meses as { lineas: { origen: string; monto: string }[] }[])
        .flatMap((mes) => mes.lineas)
        .filter((linea) => linea.origen === origen)
        .reduce((total, linea) => total + Number(linea.monto), 0);
    const antes = await dinero();
    const conceptoId = await plan.concepto();

    const orden = await ordenEnviada(cajas(conceptoId));
    expect(deOrigen(await dinero(), 'Órdenes de compra') - deOrigen(antes, 'Órdenes de compra')).toBe(56000);

    await recibido(orden, '1200');
    const despues = await dinero();
    expect(deOrigen(despues, 'Órdenes de compra') - deOrigen(antes, 'Órdenes de compra')).toBe(22400);
    expect(deOrigen(despues, 'Recibido sin factura') - deOrigen(antes, 'Recibido sin factura')).toBe(33600);
  });
});

describe('sin Órdenes de compra', () => {
  it('el presupuesto queda igual que antes, aunque haya llegado mercadería sin factura', async () => {
    const otro = presupuestoContraReal(() => sinOrdenes);
    const rubroId = await otro.rubro({ mide: 'compra', conceptoIds: [sinOrdenes.conceptoDeInventarioId] });
    const presupuestoId = await otro.presupuesto(ESTE_MES, [{ rubroId, mes: ESTE_MES, monto: '5000' }]);
    await anotar(sinOrdenes, [{ cantidad: '10', monto: '1120.00' }]);

    const reporte = await otro.reporte(presupuestoId);
    expect(await otro.fila(presupuestoId, rubroId)).toMatchObject({ real: '0.00', disponible: '5000.00' });
    expect(JSON.stringify(reporte)).not.toContain('pedido');

    const dinero = await sinOrdenes.cuenta.propietario.get('/api/presupuestos/dinero?meses=3');
    expect(JSON.stringify(dinero.cuerpo)).not.toContain('Recibido sin factura');
  });
});
