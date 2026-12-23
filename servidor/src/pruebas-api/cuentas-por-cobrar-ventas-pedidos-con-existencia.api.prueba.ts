/**
 * VCJ-8, punto 15: un pedido de lo que no hay en bodega, o de un artículo con lotes, se toma sin mover nada y descarga
 * al entregarse, con el lote que se entrega.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  articuloALaVenta,
  crearProducto,
  estados,
  existenciaDe,
  ingresar,
  prepararDescarga,
  salidasDe,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
let clienteId: string;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Apartados');
  await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = true where empresa_id = $1', [
    e.cuenta.empresaId,
  ]);
  clienteId = (await registrarCliente(e.cuenta, 'Cliente de Pedidos')).clienteId;
});

const pedido = () => ({
  clienteId,
  entrega: 'pendiente',
  motivoDeControl: 'pedido_sin_entrega',
  pagos: [],
  condicion: 'contado',
});

const entregar = (ventaId: string, cambios: Record<string, unknown> = {}) =>
  e.vendedor.post(`${VENTAS}/${ventaId}/entregar`, {
    pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
    ...cambios,
  });

describe('pedido con descarga', () => {
  it('se toma sin existencia, no mueve nada y sale al entregar cuando ya entró', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 0);

    const tomado = await vender(e, [productoId], pedido());
    expect(tomado.estado, JSON.stringify(tomado.cuerpo)).toBe(201);
    expect(await salidasDe(tomado.cuerpo.id)).toEqual([]);
    await ingresar(e, { articuloId, cantidad: 5 });
    const entregado = await entregar(tomado.cuerpo.id);

    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    expect(estados(entregado.cuerpo)).toEqual(['hecha']);
    expect(await existenciaDe(articuloId)).toBe(3);
  });

  it('con lotes, el lote se elige al entregar', async () => {
    const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias, {
      manejaLotes: true,
      manejaVencimiento: false,
    });
    const lote = await e.cuenta.propietario.post(`/api/inventarios/articulos/${articuloId}/lotes`, {
      codigo: 'P-1',
      fechaDeVencimiento: null,
    });
    await ingresar(e, { articuloId, cantidad: 5, loteId: lote.cuerpo.id, fecha: HOY });
    const productoId = await crearProducto(e, { articuloId });

    const tomado = await vender(e, [productoId], pedido());
    expect(tomado.estado, JSON.stringify(tomado.cuerpo)).toBe(201);
    const [linea] = tomado.cuerpo.lineas;
    const sinLote = await entregar(tomado.cuerpo.id);
    const conLote = await entregar(tomado.cuerpo.id, { lotes: [{ lineaId: linea.id, loteId: lote.cuerpo.id }] });

    expect(sinLote.cuerpo.error.codigo).toBe('lote_obligatorio');
    expect(conLote.estado, JSON.stringify(conLote.cuerpo)).toBe(200);
    expect(await existenciaDe(articuloId)).toBe(3);
  });
});
