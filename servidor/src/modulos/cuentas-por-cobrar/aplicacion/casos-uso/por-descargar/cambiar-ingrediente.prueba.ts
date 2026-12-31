import { describe, expect, it, vi } from 'vitest';
import { UsuarioSinBodegaDeLaCaja } from '../../../dominio/errores-de-descarga.js';
import { UsarOtroIngrediente } from './cambiar-ingrediente.js';

const operador = { cuentaId: 'c', empresaId: 'e', usuarioId: 'u', esSuperacceso: false };
const cambio = { lineaId: 'l', renglonId: 'r', de: 'fresa', a: 'vainilla' };

function puesto(veLaBodega: boolean) {
  const cambiarIngrediente = vi.fn(async () => {});
  const caso = new UsarOtroIngrediente({
    guardia: { ejecutar: (_contexto: unknown, _requisito: unknown, trabajo: () => Promise<void>) => trabajo() },
    auditoria: { registrar: async () => {} },
    pendientes: {
      bloquear: async () => ({ descarga: 'receta', cajaId: crypto.randomUUID(), ventaId: 'v', descripcion: 'Split' }),
    },
    cajas: { buscar: async () => ({ instantanea: () => ({ bodegaId: 'b' }) }) },
    inventarios: { veLaBodega: async () => veLaBodega },
    produccion: { cambiarIngrediente },
  } as unknown as ConstructorParameters<typeof UsarOtroIngrediente>[0]);
  return { caso, cambiarIngrediente };
}

describe('usar otro ingrediente', () => {
  it('quien no ve la bodega de la caja no cambia lo que lleva la línea', async () => {
    const { caso, cambiarIngrediente } = puesto(false);

    await expect(caso.ejecutar(operador, cambio)).rejects.toBeInstanceOf(UsuarioSinBodegaDeLaCaja);
    expect(cambiarIngrediente).not.toHaveBeenCalled();
  });

  it('con la bodega a la vista, lo cambia', async () => {
    const { caso, cambiarIngrediente } = puesto(true);

    await caso.ejecutar(operador, cambio);

    expect(cambiarIngrediente).toHaveBeenCalledOnce();
  });
});
