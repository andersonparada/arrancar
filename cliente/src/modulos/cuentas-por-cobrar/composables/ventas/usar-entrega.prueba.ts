import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiMostrador } from '../../servicios/mostrador.api';
import { apiVentas, type Venta } from '../../servicios/ventas.api';

vi.mock('vue', async (original) => ({ ...(await original<Record<string, unknown>>()), onMounted: () => undefined }));
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const { SIN_EXISTENCIAS_PARA_LOS_LOTES, usarEntrega } = await import('./usar-entrega');

const pedido = {
  id: 'v1',
  cajaId: 'c1',
  turnoId: 't1',
  clienteId: null,
  condicion: 'contado',
  estado: 'vigente',
  entrega: 'pendiente',
  total: '100.00',
  pagos: [],
  lineas: [{ id: 'l1', productoId: 'p1', descripcion: 'Queso', cantidad: '1' }],
} as unknown as Venta;

const medio = (id: string, esEfectivo: boolean) => ({ id, nombre: id, esEfectivo, activo: true });

const abrir = async () => {
  const entrega = usarEntrega('v1');
  await entrega.carga.cargar();
  return entrega;
};

describe('abrir la entrega de un pedido de contado', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
    vi.spyOn(apiVentas, 'obtener').mockResolvedValue(pedido);
    vi.spyOn(apiMostrador, 'medios').mockResolvedValue([
      medio('transferencia', false),
      medio('efectivo', true),
    ] as never);
    vi.spyOn(apiMostrador, 'productos').mockResolvedValue([{ id: 'p1', descarga: 'existencia' }] as never);
    vi.spyOn(apiMostrador, 'existencias').mockResolvedValue({ controlaExistencias: false } as never);
  });

  it('propone en efectivo lo que falta y deja confirmar', async () => {
    const entrega = await abrir();

    expect(entrega.filas.pagos.value).toMatchObject([{ medioId: 'efectivo', monto: '100.00' }]);
    expect(entrega.problema.value).toBeNull();
    expect(entrega.carga.datos.value.avisoDeLotes).toBeNull();
  });

  it('avisa si no se pudieron leer las existencias y el pedido lleva existencia', async () => {
    vi.spyOn(apiMostrador, 'existencias').mockRejectedValue(new Error('sin red'));

    const entrega = await abrir();

    expect(entrega.carga.datos.value.avisoDeLotes).toBe(SIN_EXISTENCIAS_PARA_LOS_LOTES);
  });
});
