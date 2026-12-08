import { describe, expect, it, vi } from 'vitest';

vi.mock('vue', async (original) => ({ ...(await original<Record<string, unknown>>()), onMounted: () => undefined }));
vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => ({ error: vi.fn(), exito: vi.fn() }) }));
const obtener = vi.fn();
const actualizar = vi.fn();
vi.mock('../../servicios/cajas.api', () => ({ apiCajas: { obtener, actualizar, crear: vi.fn() } }));
vi.mock('./referencias-de-caja', () => ({ usarReferenciasDeCaja: () => ({}) }));

const { usarFormularioDeCaja } = await import('./usar-formulario-de-caja');

describe('usarFormularioDeCaja cuando falla la carga', () => {
  it('marca el fallo, no guarda el formulario vacío y permite reintentar', async () => {
    obtener.mockRejectedValueOnce(new Error('Sin conexión'));
    const f = usarFormularioDeCaja('c1');
    await f.recargar();
    expect(f.fallo.value).toBe(true);
    expect(await f.guardar()).toBeNull();
    expect(actualizar).not.toHaveBeenCalled();

    obtener.mockResolvedValueOnce({ id: 'c1', nombre: 'Caja 1', localidadId: 'l', bodegaId: 'b', activa: false });
    await f.recargar();
    expect(f.fallo.value).toBe(false);
    expect(f.edicion.value.localidadId).toBe('l');
  });
});
