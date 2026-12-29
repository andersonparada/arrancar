import { describe, expect, it } from 'vitest';
import type { ReservaGuardada } from '../../puertos/puertos-de-intereses.js';
import type { DependenciasDeIntereses } from './dependencias-de-intereses.js';
import { FijarReservaDelRecibo, SIN_RESERVA } from './reserva-al-recibo.js';

describe('FijarReservaDelRecibo', () => {
  it('escribe «sin reserva» cuando no queda nada, para que no sobreviva un cálculo anterior', async () => {
    const guardadas: ReservaGuardada[] = [];
    const dependencias = {
      activaciones: { ultima: async () => ({ encendido: true }) },
      intereses: {
        cobro: async () => ({
          ...{ clienteId: 'c', fecha: '2026-12-01', registradoEn: new Date(), cargoIds: [] },
        }),
        cargos: async () => [],
        liquidaciones: async () => [],
        guardarReserva: async (_id: string, reserva: ReservaGuardada) => void guardadas.push(reserva),
      },
      pactos: { listar: async () => [], deCliente: async () => [] },
      configuracion: {},
      regimen: {},
    } as unknown as DependenciasDeIntereses;

    await new FijarReservaDelRecibo(dependencias).fijar('cobro');

    expect(guardadas).toEqual([SIN_RESERVA]);
  });
});
