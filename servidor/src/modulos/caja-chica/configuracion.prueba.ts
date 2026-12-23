import { describe, expect, it } from 'vitest';
import { configuracionDeCajaChica } from './configuracion.js';

describe('configuración de caja chica', () => {
  it('los topes, los vales de gasto y la separación de funciones son auditados y solo de la empresa (AUD-1)', () => {
    const auditadas = configuracionDeCajaChica.filter((c) => c.auditada);

    expect(auditadas.map((c) => c.clave).sort()).toEqual([
      'caja-chica.comprobantes.tope_por_omision',
      'caja-chica.control.separacion_de_funciones',
      'caja-chica.vales_de_gasto.permitidos',
      'caja-chica.vales_de_gasto.tope',
    ]);
    for (const variable of auditadas) expect(variable.niveles).toEqual(['empresa']);
  });
});
