import { describe, expect, it } from 'vitest';
import { cuentaDeRentaEnPorcentaje } from './reglas-de-renta-al-cerrar.js';
import { contrato } from './reglas-de-renta.soporte.js';

const porcentaje = contrato({ formaDeRenta: 'especie_porcentaje', porcentajeDeCosecha: '10', periodicidad: null });

describe('cuentaDeRentaEnPorcentaje', () => {
  it('el tope es el % de lo cosechado y la diferencia sale con signo', () => {
    const cuenta = cuentaDeRentaEnPorcentaje(porcentaje, { devengado: '3.0000', cosechado: '50.0000' });

    expect(cuenta).toMatchObject({ tope: '5.0000', devengado: '3.0000', pasaDelTope: false });
    expect(cuenta?.diferenciaEnDiezmilesimas).toBe(20_000n);
  });

  it('lo devengado de más pasa del tope', () => {
    const cuenta = cuentaDeRentaEnPorcentaje(porcentaje, { devengado: '8.0000', cosechado: '50.0000' });

    expect(cuenta).toMatchObject({ pasaDelTope: true });
    expect(cuenta?.diferenciaEnDiezmilesimas).toBe(-30_000n);
  });

  it('sin ninguna cosecha vigente (pérdida total) el tope es cero y todo lo devengado es exceso', () => {
    const cuenta = cuentaDeRentaEnPorcentaje(porcentaje, { devengado: '4.0000', cosechado: null });

    expect(cuenta).toMatchObject({ tope: '0.0000', pasaDelTope: true });
    expect(cuenta?.diferenciaEnDiezmilesimas).toBe(-40_000n);
  });

  it('un contrato sin devengos y sin cosecha no tiene diferencia', () => {
    const cuenta = cuentaDeRentaEnPorcentaje(porcentaje, { devengado: '0.0000', cosechado: null });

    expect(cuenta?.diferenciaEnDiezmilesimas).toBe(0n);
  });

  it('un contrato que no paga en porcentaje no se cuenta', () => {
    expect(cuentaDeRentaEnPorcentaje(contrato(), { devengado: '1.0000', cosechado: '5.0000' })).toBeNull();
  });
});
