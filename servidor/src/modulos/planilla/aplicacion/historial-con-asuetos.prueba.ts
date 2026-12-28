import { describe, expect, it } from 'vitest';
import { LectorDeHistorialConAsuetos } from './historial-con-asuetos.js';
import type { HistorialDeLaPersona, LectorDeHistorialDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { CalendarioDelGoce } from './puertos/puertos-de-vacaciones.js';

const incapacidad = (fecha: string) => ({
  fecha,
  cantidad: '1',
  suspension: true,
  igss: true,
  fechaAncla: '2027-01-04',
});

async function asuetosDe(fechas: string[]) {
  const historial: HistorialDeLaPersona = {
    recibos: [],
    pagos: [],
    goces: [],
    provisiones: [],
    anotaciones: fechas.map(incapacidad),
  };
  const pedidos: string[] = [];
  const lector = {
    historial: async () => new Map([['t', historial]]),
    pendientes: async () => new Map(),
    conReintegroPorPagar: async () => new Set<string>(),
    nombres: async () => new Map(),
  } satisfies LectorDeHistorialDeFiniquito;
  const calendario: CalendarioDelGoce = {
    de: async (_, { desde, hasta }) => {
      pedidos.push(`${desde} ${hasta}`);
      const asuetos = [{ fecha: `${desde.slice(0, 4)}-05-01`, medioDia: false }];
      return { localidadId: 'l', fechaAncla: '2027-01-04', asuetos };
    },
  };
  const leido = await new LectorDeHistorialConAsuetos(lector, calendario).historial('p', ['t']);
  return { asuetos: leido.get('t')?.asuetos, pedidos };
}

describe('el historial del finiquito con asuetos', () => {
  it('lee los de cada año en que hubo incapacidades', async () => {
    const { asuetos, pedidos } = await asuetosDe(['2027-04-30', '2026-12-30']);

    expect(asuetos).toEqual(['2026-05-01', '2027-05-01']);
    expect(pedidos).toEqual(['2026-12-30 2026-12-31', '2027-04-30 2027-12-31']);
  });

  it('con una sola incapacidad no consulta el calendario', async () => {
    expect(await asuetosDe(['2027-04-30'])).toEqual({ asuetos: undefined, pedidos: [] });
  });
});
