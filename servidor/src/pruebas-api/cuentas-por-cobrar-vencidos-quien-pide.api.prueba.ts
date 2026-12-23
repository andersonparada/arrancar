/** VCJ-6, pruebas 1 y 2 del 2026-12-23: quien autoriza ve a quien tiene la sesión, no a quien vendió. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  articuloConLotes,
  AYER,
  lineaPendiente,
  permitirVencidos,
  ventaDelLote,
  venderDelLote,
} from './soporte/escenario-de-lotes-a-la-venta.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { prepararDescarga, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'VencidosQuienPide');
  await permitirVencidos(entorno, e.cuenta.empresaId);
});

/** El solicitante del cuerpo es falso a propósito: el servidor no debe usarlo. */
const ver = async (quien: ClienteApi, salida: { tipo: string } & Record<string, unknown>) => {
  const cuerpo = { ...salida, solicitante: 'Otra Persona (otra)' };
  const respuesta = await quien.post(`/api/${P}/lotes-vencidos/${salida.tipo}`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.solicitante as string;
};

async function textoDe(usuarioId: string): Promise<string> {
  const [fila] = await comoPropietario<{ texto: string }>(
    `select nombres || ' ' || apellidos || ' (' || usuario || ')' as texto from core.usuarios where id = $1`,
    [usuarioId],
  );
  return fila!.texto;
}

const elDueno = () => `Dueño VencidosQuienPide (${e.cuenta.usuario})`;

describe('quién pide la autorización de un lote vencido', () => {
  it('al vender, es quien tiene la sesión', async () => {
    const { productoId, lote } = await articuloConLotes(e);
    const venta = ventaDelLote(e, { productoId, loteId: await lote(AYER, 5), cantidad: 1 });
    const { cajaId, claveDeIdempotencia, lineas } = venta;

    const solicitante = await ver(e.vendedor, { tipo: 'venta', cajaId, claveDeIdempotencia, lineas });

    expect(solicitante).toBe(await textoDe(e.vendedorId));
    expect(solicitante).toContain('Vera Ventas (');
  });

  it('al entregar, es quien entrega y no quien vendió', async () => {
    await comoPropietario(
      'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
      [e.cuenta.empresaId],
    );
    const { clienteId } = await registrarCliente(e.cuenta, 'Pedido de quien pide');
    const { productoId, lote } = await articuloConLotes(e);
    const loteId = await lote(AYER, 2);
    const venta = ventaDelLote(e, { productoId, loteId, cantidad: 2 });
    const pedido = await e.vendedor.post(VENTAS, {
      ...venta,
      ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega' },
      anticipo: { naturaleza: 'bien' },
    });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    const lotes = [{ lineaId: pedido.cuerpo.lineas[0].id as string, loteId }];

    const solicitante = await ver(e.cuenta.propietario, { tipo: 'entrega', ventaId: pedido.cuerpo.id, lotes });

    expect(solicitante).toBe(elDueno());
  });

  it('al descargar, es quien descarga y no quien vendió', async () => {
    const { productoId, lote } = await articuloConLotes(e);
    const venta = await venderDelLote(e, { productoId, loteId: await lote(null, 0), cantidad: 2 });
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    const { lineaId } = await lineaPendiente(e, venta.cuerpo.id);
    const lotes = [{ loteId: await lote(AYER, 2), cantidad: '2' }];

    const solicitante = await ver(e.cuenta.propietario, { tipo: 'descarga', lineaId, lotes });

    expect(solicitante).toBe(elDueno());
  });
});
