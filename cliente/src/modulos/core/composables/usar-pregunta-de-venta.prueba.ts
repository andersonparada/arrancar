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

    expect(responder).toHaveBeenCalledWith({ esOtraVenta: true });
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

    expect(responder).toHaveBeenCalledWith({ esOtraVenta: true });
  });
});
