import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../core/compartido/pruebas/dobles-compartidos.js';
import type { ConsultasParaApagar } from '../puertos/puertos-para-apagar.js';
import { RevisorAlApagar } from './revisor-al-apagar.js';

const conPedidos = (pedidos: number): ConsultasParaApagar => ({
  turnosAbiertos: async () => 0,
  pedidosPorCobrarEnTurno: async () => pedidos,
  movimientosEnTransito: async () => 0,
  cajasConEfectivoSinRetirar: async () => 0,
  saldosDeLaCartera: async () => ({ porCobrarCentavos: 0, aFavorCentavos: 0, clientes: 0 }),
  descargasPendientes: async () => 0,
  hayExistencias: async () => false,
});

const avisosAlApagarLaCaja = async (pedidos: number) => {
  const operador = operadorDePrueba({ recursosAlcanceTotal: ['cuentas-por-cobrar.cajas'] });
  const cambios = { apaga: ['caja' as const], enciende: [] };
  return (await new RevisorAlApagar(conPedidos(pedidos)).revisar(cambios, operador)).avisos;
};

describe('aviso al apagar la caja con pedidos por cobrar', () => {
  it.each([
    [0, []],
    [
      1,
      ['Queda 1 pedido por cobrar de una caja con turno. Para cobrarlo tendrá que encender la caja y abrir un turno.'],
    ],
    [
      3,
      ['Quedan 3 pedidos por cobrar de cajas con turno. Para cobrarlos tendrá que encender la caja y abrir un turno.'],
    ],
  ])('con %i', async (pedidos, avisos) => {
    expect(await avisosAlApagarLaCaja(pedidos)).toEqual(avisos);
  });
});
