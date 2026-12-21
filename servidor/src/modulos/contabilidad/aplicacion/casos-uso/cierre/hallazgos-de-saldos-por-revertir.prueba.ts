import { describe, expect, it } from 'vitest';
import type { SaldosDeAuxiliares } from '../../../../core/contratos/contabilidad.contratos.js';
import { hallazgosDeSaldosPorRevertir, rolesPorRevertir } from './hallazgos-de-saldos-por-revertir.js';

const respuesta = (saldosPorRevertir?: SaldosDeAuxiliares['saldosPorRevertir']): { saldos: SaldosDeAuxiliares } => ({
  saldos: {
    nombreDelModulo: 'Planilla',
    lineas: [],
    pendientes: [],
    ...(saldosPorRevertir ? { saldosPorRevertir } : {}),
  },
});

const aviso = { roles: ['provision_aguinaldo' as const], mensaje: 'el contador debe revertirlos' };

describe('hallazgosDeSaldosPorRevertir', () => {
  it('avisa mientras el mayor del rol conserva saldo', () => {
    const hallazgos = hallazgosDeSaldosPorRevertir([respuesta(aviso)], new Map([['provision_aguinaldo', -300_000]]));

    expect(hallazgos).toEqual([
      { codigo: 'saldos_por_revertir', nivel: 'aviso', mensaje: 'Planilla: el contador debe revertirlos' },
    ]);
  });

  it('deja de avisar cuando el contador revirtió y el mayor quedó en cero', () => {
    expect(hallazgosDeSaldosPorRevertir([respuesta(aviso)], new Map([['provision_aguinaldo', 0]]))).toEqual([]);
  });

  it('un módulo que no pide revisar nada no genera aviso y sus roles no se buscan', () => {
    expect(hallazgosDeSaldosPorRevertir([respuesta()], new Map())).toEqual([]);
    expect(rolesPorRevertir([respuesta(), respuesta(aviso), respuesta(aviso)])).toEqual(['provision_aguinaldo']);
  });
});
