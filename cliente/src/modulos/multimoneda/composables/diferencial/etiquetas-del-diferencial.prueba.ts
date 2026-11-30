import { describe, expect, it } from 'vitest';
import type { FilaDelDiferencial, ReporteDelDiferencial, TotalesDelDiferencial } from '../../servicios/diferencial.api';
import {
  cifrasDelReporte,
  conReversion,
  deCentavos,
  lineasDeImpresion,
  signoDelResultado,
  tratosDeLaFila,
} from './etiquetas-del-diferencial';

const totales: TotalesDelDiferencial = {
  realizadoCentavos: 1500,
  noRealizadoCentavos: -2500,
  reversionCentavos: 300,
  gananciasCentavos: 1800,
  perdidasCentavos: -2500,
  resultadoCentavos: -700,
};
const monto = (valor: number) => `Q ${valor.toFixed(2)}`;

describe('deCentavos y signoDelResultado', () => {
  it('pasa centavos a quetzales', () => {
    expect(deCentavos(312000)).toBe(3120);
    expect(deCentavos(-5)).toBe(-0.05);
  });
  it('distingue ganancia, pérdida y cero', () => {
    expect(signoDelResultado(1)).toBe('ganancia');
    expect(signoDelResultado(-1)).toBe('perdida');
    expect(signoDelResultado(0)).toBe('neutro');
  });
});

describe('cifrasDelReporte', () => {
  it('con el método acumulativo no muestra la reversión', () => {
    const etiquetas = cifrasDelReporte(totales, false, monto).map((c) => c.etiqueta);
    expect(etiquetas).not.toContain('Reversión del cierre anterior');
  });
  it('con reversión la muestra y destaca el resultado', () => {
    const cifras = cifrasDelReporte(totales, true, monto);
    expect(cifras.find((c) => c.etiqueta.startsWith('Reversión'))?.valor).toBe('Q 3.00');
    expect(cifras.at(-1)).toEqual({ etiqueta: 'Resultado del mes', valor: 'Q -7.00', destacado: true });
  });
});

describe('lineasDeImpresion y conReversion', () => {
  const reporte = { mes: '2026-05', moneda: null, metodo: 'reversion' } as ReporteDelDiferencial;
  it('dice mes, moneda y método', () => {
    expect(lineasDeImpresion(reporte)).toEqual([
      'Mes: mayo de 2026',
      'Moneda: todas',
      'Método: Con reversión del cierre anterior',
    ]);
    expect(conReversion(reporte)).toBe(true);
    expect(conReversion({ metodo: 'acumulativo' })).toBe(false);
  });
});

describe('tratosDeLaFila', () => {
  it('redacta solo los que existen', () => {
    const fila = {
      sugerenciaDelRealizado: null,
      sugerenciaDelNoRealizado: { trato: 'deducible', texto: 'Pérdida deducible.' },
    } as FilaDelDiferencial;
    expect(tratosDeLaFila(fila)).toEqual(['No realizado: Pérdida deducible.']);
  });
});

describe('cifrasDelReporte por naturaleza', () => {
  it('separa realizado y pérdida no realizada de las cuentas por pagar', () => {
    const cxp = { ...totales, realizadoCentavos: 30000, noRealizadoCentavos: -80000, resultadoCentavos: -50000 };
    const cifras = cifrasDelReporte(cxp, false, monto);
    expect(cifras.find((c) => c.etiqueta === 'Realizado')?.valor).toBe('Q 300.00');
    expect(cifras.find((c) => c.etiqueta === 'No realizado')?.valor).toBe('Q -800.00');
    expect(cifras.at(-1)?.valor).toBe('Q -500.00');
  });
});
