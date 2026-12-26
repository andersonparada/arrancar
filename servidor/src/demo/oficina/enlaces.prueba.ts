import { describe, expect, it } from 'vitest';
import { EMPRESA_A } from './datos.js';
import { enlacesDe } from './enlaces.js';

const enlaces = enlacesDe(EMPRESA_A, { cuentaBancaria: 'Cuenta', gastos: [], conceptosDeBancos: [] });

describe('los enlaces de la empresa con planilla de la oficina', () => {
  it('traen el ajuste a la cuota mínima y la mano de obra de producción, para que nada quede sin partida', () => {
    expect(enlaces).toContainEqual([
      'cuotas_de_seguridad_social_por_pagar',
      'Ajuste a la cuota mínima del IGSS (patrono)',
      'Cuotas del IGSS por pagar',
    ]);
    expect(enlaces).toContainEqual(['mano_de_obra_de_produccion', '', 'Sueldos']);
    expect(enlaces).toContainEqual(['mano_de_obra_de_produccion', 'Cuota patronal del IGSS', 'Cuotas patronales']);
  });
});
