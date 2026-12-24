import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from '../calendario.js';
import { planDelComercio } from '../comercio/plan.js';
import { CIFRAS_DE_EJEMPLO_DEL_COMERCIO } from './cifras-de-ejemplo.soporte.js';
import { minutosDelComercio } from './comercio-minutos.js';

const texto = JSON.stringify(
  minutosDelComercio(CIFRAS_DE_EJEMPLO_DEL_COMERCIO, planDelComercio(calendarioDeLaDemo('2027-01-04', '2027-01-04'))),
);

describe('los minutos del comercio', () => {
  it('dicen qué motivo de control elegir y qué se le dice al cliente', () => {
    expect(texto).toContain('En «Motivo de control» elija «Pendiente de factura electrónica»');
    expect(texto).toContain('Mientras se conecta el certificador, la factura se emite aparte');
  });

  it('mandan revisar el artículo al recibir la compra en bodega', () => {
    expect(texto).toContain('revise que diga Cemento (saco). «Cantidad recibida»: 10');
    expect(texto).toContain('menú «Inventarios» › «Operación» › «Por recibir»');
  });

  it('traen el desglose en billetes de lo que se cuenta al cerrar', () => {
    expect(texto).toContain('Cuenta 2 de Q200, 1 de Q50 y 1 de Q5 = Q455.00');
  });

  it('mandan repartir el cobro entre las facturas antes de registrarlo', () => {
    expect(texto).toContain('Toque «Repartir desde la más vieja»');
  });
});
