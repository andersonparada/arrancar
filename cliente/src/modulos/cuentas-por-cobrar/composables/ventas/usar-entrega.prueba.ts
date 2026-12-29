import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sesionDePrueba } from '@/modulos/core/composables/sesion-de-prueba.soporte';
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
    vi.spyOn(apiMostrador, 'catalogo').mockResolvedValue({
      medios: [medio('transferencia', false), medio('efectivo', true)],
      productos: [{ id: 'p1', descarga: 'existencia' }],
      cajas: [{ id: 'c1', clase: 'directa' }],
    } as never);
    vi.spyOn(apiMostrador, 'existencias').mockResolvedValue({ controlaExistencias: false } as never);
  });

  it('en la caja directa, con Bancos, solo ofrece efectivo', async () => {
    await sesionDePrueba({ modulosActivos: ['bancos'] });

    const entrega = await abrir();

    expect(entrega.carga.datos.value.medios.map(({ id }) => id)).toEqual(['efectivo']);
    expect(entrega.carga.datos.value.soloEfectivo).toBe(true);
  });

  it('propone en efectivo lo que falta y deja confirmar', async () => {
    const entrega = await abrir();

    expect(entrega.filas.pagos.value).toMatchObject([{ medioId: 'efectivo', monto: '100.00' }]);
    expect(entrega.problema.value).toBeNull();
    expect(entrega.carga.datos.value.avisoDeLotes).toBeNull();
  });

  it('al cambiar de efectivo a otro medio, lo escrito en «Recibe» ya no cuenta', async () => {
    const entrega = await abrir();
    const [fila] = entrega.filas.pagos.value;
    fila!.recibido = '-5';
    expect(entrega.problema.value).toContain('Recibe');

    fila!.medioId = 'transferencia';

    expect(entrega.filas.porRevisar.value).toBe(false);
    expect(entrega.problema.value).toBeNull();
    fila!.monto = '60';
    expect(entrega.problema.value).toContain('exactamente lo que falta');
  });

  it('avisa si no se pudieron leer las existencias y el pedido lleva existencia', async () => {
    vi.spyOn(apiMostrador, 'existencias').mockRejectedValue(new Error('sin red'));

    const entrega = await abrir();

    expect(entrega.carga.datos.value.avisoDeLotes).toBe(SIN_EXISTENCIAS_PARA_LOS_LOTES);
  });
});
