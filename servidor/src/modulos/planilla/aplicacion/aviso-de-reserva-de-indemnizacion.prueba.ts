import { describe, expect, it } from 'vitest';
import { AvisoDeReservaDeIndemnizacion } from './aviso-de-reserva-de-indemnizacion.js';

const OPERADOR = { cuentaId: 'c', empresaId: 'e', usuarioId: 'u' };

const avisosCon = (hecha: boolean, regimen: { regimenIsr: string | null } | null) =>
  new AvisoDeReservaDeIndemnizacion({
    eleccion: { hecha: async () => hecha },
    regimen: { regimenIsr: async () => regimen },
    reloj: { hoy: async () => '2026-12-24' },
  }).avisos(OPERADOR);

describe('el aviso de la reserva para indemnizaciones', () => {
  it('sobre utilidades y sin elegir, lo dice con su régimen', async () => {
    const [aviso] = await avisosCon(false, { regimenIsr: 'utilidades' });

    expect(aviso?.mensaje).toBe(
      'Está en régimen sobre utilidades: decida con su contador si llevará reserva para indemnizaciones y pida el cambio a soporte.',
    );
  });

  it('sin saber el régimen, el texto es neutro', async () => {
    const [aviso] = await avisosCon(false, null);

    expect(aviso?.mensaje).toBe(
      'Decida con su contador si llevará reserva para indemnizaciones y pida el cambio a soporte.',
    );
  });

  it('no sale en otro régimen ni cuando no aplica el ISR', async () => {
    expect(await avisosCon(false, { regimenIsr: 'opcional_simplificado' })).toEqual([]);
    expect(await avisosCon(false, { regimenIsr: null })).toEqual([]);
  });

  it('deja de salir cuando la empresa ya eligió', async () => {
    expect(await avisosCon(true, { regimenIsr: 'utilidades' })).toEqual([]);
  });
});
