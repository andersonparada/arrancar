import { describe, expect, it } from 'vitest';
import { configuracionDeCuentasPorLiquidar } from './configuracion.js';

describe('configuración de Cuentas por liquidar', () => {
  it('los controles de anticipos y de gastos sin documento son auditados y solo de la empresa (SOP-1b)', () => {
    const auditadas = configuracionDeCuentasPorLiquidar.filter((c) => c.auditada);

    expect(auditadas.map((c) => [c.clave, c.niveles])).toEqual([
      ['cuentas-por-liquidar.anticipos.bloquear_con_vencidos', ['empresa']],
      ['cuentas-por-liquidar.gastos_sin_documento.permitidos', ['empresa']],
    ]);
  });
});
