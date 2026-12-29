import { beforeEach, describe, expect, it, vi } from 'vitest';

const avisos = {
  error: vi.fn(),
  exito: vi.fn(),
  info: vi.fn(),
  cerrarErrores: vi.fn(),
  confirmar: vi.fn(async () => true),
};
const api = { listar: vi.fn(), ingresar: vi.fn(), porAclarar: vi.fn() };

vi.mock('vue', async (original) => ({ ...(await original<object>()), onMounted: vi.fn() }));
vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => avisos }));
vi.mock('@/modulos/core/almacenes/sesion', () => ({
  usarSesion: () => ({ puede: () => true, moduloActivo: () => true }),
}));
vi.mock('@/modulos/core/utilidades/formato', () => ({
  formatearMonto: (v: string) => `Q ${v}`,
  formatearFecha: String,
}));
vi.mock('../../servicios/sin-cartera.api', () => ({ apiSinCartera: api }));

const { usarSinCartera } = await import('./usar-sin-cartera');

const renglon = {
  documentoId: 'd1',
  clase: 'por_cobrar_sin_cartera',
  tipo: 'factura',
  serie: null,
  numero: '1',
  clienteId: 'c1',
  clienteNombre: 'Ana',
  fechaEmision: '2026-10-01',
  total: '10.00',
  saldo: '10.00',
  impedimento: null,
} as const;

async function conUnaMarcada() {
  const bandeja = usarSinCartera();
  await bandeja.cargar();
  bandeja.marcas.alternar(bandeja.visibles.value[0]!);
  return bandeja;
}

describe('ingresar desde la bandeja', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listar.mockResolvedValue([renglon]);
    api.ingresar.mockResolvedValue({ ingresados: 1, avisos: ['Ana debe de más'] });
    api.porAclarar.mockResolvedValue({});
  });

  it('confirma, envía documento y clase, limpia las marcas y vuelve a leer', async () => {
    const bandeja = await conUnaMarcada();
    await bandeja.ingresar();
    expect(api.ingresar).toHaveBeenCalledWith([{ documentoId: 'd1', clase: 'por_cobrar_sin_cartera' }]);
    expect(bandeja.marcas.claves.value).toEqual([]);
    expect(api.listar).toHaveBeenCalledTimes(2);
    expect(avisos.exito).toHaveBeenCalledWith('Se ingresó 1 documento a la cartera.', expect.anything());
    expect(avisos.info).toHaveBeenCalledWith('Ana debe de más');
  });

  it('si no se confirma no envía nada', async () => {
    avisos.confirmar.mockResolvedValueOnce(false);
    const bandeja = await conUnaMarcada();
    await bandeja.ingresar();
    expect(api.ingresar).not.toHaveBeenCalled();
  });

  it('si el servidor rechaza, avisa, conserva la marca y vuelve a leer la bandeja', async () => {
    api.ingresar.mockRejectedValueOnce(new Error('El documento ya no tiene saldo fuera de la cartera.'));
    const bandeja = await conUnaMarcada();
    await bandeja.ingresar();
    expect(avisos.error).toHaveBeenCalledWith('El documento ya no tiene saldo fuera de la cartera.');
    expect(bandeja.marcas.marcados.value).toHaveLength(1);
    expect(api.listar).toHaveBeenCalledTimes(2);
  });
});
