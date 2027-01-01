import { describe, expect, it, vi } from 'vitest';
import type { VentasPorLigar } from '../utilidades/ventas-anotadas';
import { usarPreguntaDeVenta } from './usar-pregunta-de-venta';

const halladas: VentasPorLigar = { ventas: [], enOtraCaja: 0, delDia: { cuantas: 1, totalCentavos: 11200 } };
const factura = { totalCentavos: 11200, fecha: '2027-01-01' };

function preparar() {
  const responder = vi.fn(async () => {});
  return { responder, pregunta: usarPreguntaDeVenta({ buscar: async () => halladas, responder }) };
}

describe('contestar que es otra venta', () => {
  it('desde la pregunta que salió al registrar, registra con esa respuesta', async () => {
    const { pregunta, responder } = preparar();
    pregunta.preguntar(halladas, factura);

    await pregunta.no();

    expect(responder).toHaveBeenCalledWith({ esOtraVenta: true }, false);
    expect(pregunta.abierta.value).toBeNull();
  });

  it('abierta desde el aviso solo se cierra: nadie ha pedido registrar', async () => {
    const { pregunta, responder } = preparar();
    await pregunta.elegir(factura);

    await pregunta.no();

    expect(responder).not.toHaveBeenCalled();
    expect(pregunta.abierta.value).toBeNull();
  });

  it('tras «elegir otras» sigue siendo la pregunta del registro', async () => {
    const { pregunta, responder } = preparar();
    pregunta.preguntar(halladas, factura);
    await pregunta.elegirOtras();

    await pregunta.no();

    expect(responder).toHaveBeenCalledWith({ esOtraVenta: true }, false);
  });
});

const venta = (ventaId: string, condicion: 'contado' | 'fiada') => ({
  ...{ ventaId, numero: ventaId, fecha: '2027-01-01', totalCentavos: 5600, condicion },
  motivo: null,
});
const dos: VentasPorLigar = { ventas: [venta('a', 'contado'), venta('b', 'fiada')], enOtraCaja: 0, delDia: null };

describe('elegir varias ventas', () => {
  it('marcar fiadas y de contado lo dice y no deja ligar', async () => {
    const responder = vi.fn(async () => {});
    const pregunta = usarPreguntaDeVenta({ buscar: async () => dos, responder });
    await pregunta.elegir(factura);

    pregunta.marcar('a');
    pregunta.marcar('b');
    await pregunta.si();

    expect(pregunta.falta.value).toContain('fiadas y de contado');
    expect(responder).not.toHaveBeenCalled();
  });

  it('abierta desde el aviso lo dice al responder, y sin confirmar la ventana sigue abierta', async () => {
    const responder = vi.fn(async () => false);
    const pregunta = usarPreguntaDeVenta({ buscar: async () => dos, responder });
    await pregunta.elegir({ ...factura, totalCentavos: 5600 });

    pregunta.marcar('a');
    await pregunta.si();

    expect(responder).toHaveBeenCalledWith({ ventasAnotadas: ['a'] }, true);
    expect(pregunta.abierta.value).not.toBeNull();
  });

  it('si la búsqueda falla desde el aviso, el error queda a la vista hasta el siguiente intento', async () => {
    const buscar = vi.fn(async () => dos).mockRejectedValueOnce(new Error('Sin conexión.'));
    const pregunta = usarPreguntaDeVenta({ buscar, responder: async () => {} });

    await pregunta.elegir(factura);
    expect(pregunta.error.value).toBe('Sin conexión.');
    await pregunta.elegir(factura);

    expect(pregunta.error.value).toBeNull();
  });
});
