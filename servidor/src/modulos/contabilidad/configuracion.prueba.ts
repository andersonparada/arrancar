import { describe, expect, it } from 'vitest';
import { configuracionDeContabilidad } from './configuracion.js';

describe('configuración de contabilidad', () => {
  it('la aprobación de partidas y los ajustes de lo salido y lo producido son auditados y solo de la empresa (AUD-1)', () => {
    const auditadas = configuracionDeContabilidad.filter((c) => c.auditada);

    expect(auditadas.map((c) => c.clave).sort()).toEqual([
      'contabilidad.inventarios.ajuste_de_lo_producido',
      'contabilidad.inventarios.ajuste_de_lo_salido',
      'contabilidad.partidas.requieren_aprobacion',
    ]);
    for (const variable of auditadas) expect(variable.niveles).toEqual(['empresa']);
  });
});
