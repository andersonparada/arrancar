import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Caja } from '../../../dominio/caja.js';
import { LoteVencido, SinExistencia } from '../../../dominio/errores-de-descarga.js';
import { EscenarioDeVentasEnMemoria } from '../../../pruebas/escenario-de-ventas.js';

/** El día de la venta en el reloj de la prueba es el 2026-11-20. */
let e: EscenarioDeVentasEnMemoria;
let medicina: string;
let loteId: string;

beforeEach(async () => {
  e = await new EscenarioDeVentasEnMemoria().preparar();
  e.paraVender.inventarios = true;
  e.paraVender.funcionesDeLaEmpresa!.controlDeExistencias = true;
  const bodegaId = randomUUID();
  e.inventarios.bodegas.set(bodegaId, 'Tienda');
  const caja = Caja.crear(e.empresa, { nombre: 'Con bodega', localidadId: null, bodegaId, activa: true });
  await e.cajas.agregar(caja);
  e.cajaId = caja.id.valor;
  medicina = randomUUID();
  loteId = randomUUID();
  e.catalogar(e.producto(medicina, 5000, { tipo: 'articulo', descarga: 'existencia', articuloId: 'art-medicina' }));
});

const conLoteQueVence = (fechaDeVencimiento: string | null) =>
  e.inventarios.lotesGuardados.push({ id: loteId, codigo: 'L-1', fechaDeVencimiento });

const solicitud = () => e.solicitud({ lineas: [{ productoId: medicina, cantidad: '1', loteId, descuento: null }] });

describe('lotes vencidos al vender', () => {
  it.each(['2026-11-20', '2026-12-01', null])('se vende el lote que vence %s', async (vencimiento) => {
    conLoteQueVence(vencimiento);

    await expect(e.registrar.ejecutar(e.operador, solicitud())).resolves.toMatchObject({ estado: 'vigente' });
    expect(e.inventarios.salidas[0]!.renglones[0]).toMatchObject({ loteId });
  });

  it('rechaza el que venció ayer sin ordenar nada, aunque se permita dejar por descargar', async () => {
    conLoteQueVence('2026-11-19');
    e.inventarios.sinExistencia.add('art-medicina');

    await expect(e.registrar.ejecutar(e.operador, solicitud())).rejects.toThrow(LoteVencido);
    expect(e.ventas.guardadas).toHaveLength(0);
    expect(e.inventarios.salidas).toHaveLength(0);
  });
});

describe('reintento a la vez de la última unidad', () => {
  it('si no queda existencia porque ganó el mismo pedido, responde con esa venta', async () => {
    e.controles.controles.sinExistencia = 'bloquear';
    conLoteQueVence(null);
    const pedido = solicitud();
    const ganadora = await e.registrar.ejecutar(e.operador, pedido);
    e.inventarios.sinExistencia.add('art-medicina');
    vi.spyOn(e.ventas, 'buscarPorClave').mockResolvedValueOnce(null);

    await expect(e.registrar.ejecutar(e.operador, pedido)).resolves.toMatchObject({ id: ganadora.id });
    await expect(e.registrar.ejecutar(e.operador, solicitud())).rejects.toThrow(SinExistencia);
  });
});
