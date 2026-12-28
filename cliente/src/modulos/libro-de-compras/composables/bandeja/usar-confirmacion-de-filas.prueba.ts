import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiDteRecibidos, type DteRecibido } from '../../servicios/dte-recibidos.api';
import { usarConfirmacionDeFilas } from './usar-confirmacion-de-filas';

/** 150 facturas de 150 proveedores nuevos: más de los que el servidor admite en una solicitud. */
const filas = Array.from({ length: 150 }, (_, i) => ({ id: `f${i}`, nitEmisor: `N${i}` }) as DteRecibido);

const vistaPrevia = ({ ids }: { ids: string[] }) => ({
  resultados: ids.map((id) => {
    const nit = `N${id.slice(1)}`;
    const usado = { tipoDePersona: 'juridica', razonSocial: `Proveedor ${nit}` };
    return {
      id,
      ok: true,
      proveedorNuevo: {
        nit,
        nombreDelDte: nit,
        accion: 'crear',
        usado,
        propuesta: { tipoDePersona: 'juridica', individual: { nombres: '' }, juridica: usado },
      },
    };
  }),
});

beforeEach(() => setActivePinia(createPinia()));

describe('confirmar más proveedores nuevos de los que caben en una solicitud', () => {
  it('cada solicitud lleva solo los proveedores de sus filas', async () => {
    const previa = vi.spyOn(apiDteRecibidos, 'vistaPrevia').mockImplementation(async (p) => vistaPrevia(p) as never);
    const confirmar = vi.spyOn(apiDteRecibidos, 'confirmar').mockResolvedValue({ resultados: [] } as never);
    const confirmacion = usarConfirmacionDeFilas(() => undefined);

    await confirmacion.abrir(filas);
    await confirmacion.previa.calcular();
    await confirmacion.confirmar();

    for (const [pedido] of [...previa.mock.calls.slice(2), ...confirmar.mock.calls]) {
      const nits = Object.keys(pedido.proveedoresNuevos ?? {});
      expect(nits.sort()).toEqual(pedido.ids.map((id) => `N${id.slice(1)}`).sort());
    }
    expect(confirmar).toHaveBeenCalledTimes(2);
  });
});
