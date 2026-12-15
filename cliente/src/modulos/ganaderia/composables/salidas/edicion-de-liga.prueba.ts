import { describe, expect, it } from 'vitest';
import { datosDeLiga, erroresDeLiga, ligaCerrada } from './edicion-de-liga';

describe('edición de la liga', () => {
  it('exige la referencia, hasta 60 letras', () => {
    expect(erroresDeLiga(ligaCerrada()).referencia).toBeDefined();
    expect(erroresDeLiga({ ...ligaCerrada(), referencia: 'x'.repeat(61) }).referencia).toBeDefined();
  });
  it('la fecha solo viaja en Ventas y cobros', () => {
    const base = { ...ligaCerrada(), referencia: ' ABC ', fecha: '2026-03-01' };
    expect(datosDeLiga(base)).toEqual({ modulo: 'libro-de-ventas', referencia: 'ABC', fecha: null });
    expect(datosDeLiga({ ...base, modulo: 'cuentas-por-cobrar' })?.fecha).toBe('2026-03-01');
  });
});
