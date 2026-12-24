import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from '../calendario.js';
import { planDelComercio } from '../comercio/plan.js';
import type { CifrasDeLaHoja } from './comercio-cifras.js';
import { minutosDelComercio } from './comercio-minutos.js';

const cifras: CifrasDeLaHoja = {
  ...{ deudores: [], porCobrar: 0, porPagar: 0, banco: 0, guardado: 0, existencia: null, nitDelProveedor: '1' },
  productos: [{ producto: 'Cemento (saco)', margen: '1.00' }],
};
const texto = JSON.stringify(
  minutosDelComercio(cifras, planDelComercio(calendarioDeLaDemo('2027-01-04', '2027-01-04'))),
);

describe('los minutos del comercio', () => {
  it('dicen qué motivo de control elegir y qué se le dice al cliente', () => {
    expect(texto).toContain('En «Motivo de control» elija «Pendiente de factura electrónica»');
    expect(texto).toContain('Mientras se conecta el certificador, la factura se emite aparte');
  });

  it('mandan revisar el artículo al recibir la compra en bodega', () => {
    expect(texto).toContain('Revise que diga Cemento (saco) y ponga 10');
  });

  it('traen el desglose en billetes de lo que se cuenta al cerrar', () => {
    expect(texto).toContain('Cuenta 2 de Q200, 1 de Q50 y 1 de Q5 = Q455.00');
  });
});
