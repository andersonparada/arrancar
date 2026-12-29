import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { datosDeLiga, erroresDeLiga, ligaCerrada, opcionesDeDocumentos, textoDelDocumento } from './edicion-de-liga';

const documento = {
  referencia: 'ref-1',
  numero: 'A-1',
  fecha: '2026-03-01',
  cliente: 'Coyote Pérez',
  delCliente: true,
  total: null,
  moneda: null,
};

beforeEach(() => setActivePinia(createPinia()));

describe('edición de la liga', () => {
  it('exige la referencia, hasta 60 letras', () => {
    expect(erroresDeLiga(ligaCerrada()).referencia).toBeDefined();
    expect(erroresDeLiga({ ...ligaCerrada(), referencia: 'x'.repeat(61) }).referencia).toBeDefined();
  });
  it('en Ventas y cobros la fecha es obligatoria y sin ella no se manda', () => {
    const base = { ...ligaCerrada(), modulo: 'cuentas-por-cobrar' as const, referencia: '15' };
    expect(erroresDeLiga(base).fecha).toBeDefined();
    expect(datosDeLiga(base)).toBeNull();
    expect(erroresDeLiga({ ...base, fecha: '2026-03-01' }).fecha).toBeUndefined();
  });
  it('la fecha solo viaja en Ventas y cobros', () => {
    const base = { ...ligaCerrada(), referencia: ' ABC ', fecha: '2026-03-01' };
    expect(datosDeLiga(base)).toEqual({ modulo: 'libro-de-ventas', referencia: 'ABC', fecha: null });
    expect(datosDeLiga({ ...base, modulo: 'cuentas-por-cobrar' })?.fecha).toBe('2026-03-01');
  });
  it('con un documento elegido de la lista no pide escribir nada y manda su referencia', () => {
    const base = { ...ligaCerrada(), documentos: [documento], elegido: 'ref-1' };
    expect(erroresDeLiga(base)).toEqual({});
    expect(datosDeLiga(base)).toEqual({ modulo: 'libro-de-ventas', referencia: 'ref-1', fecha: null });
    expect(datosDeLiga({ ...base, modulo: 'cuentas-por-cobrar' })?.fecha).toBe('2026-03-01');
  });
  it('la lista ofrece escribirlo, agrupa los del comprador y sin monto no lo inventa', () => {
    const opciones = opcionesDeDocumentos([documento, { ...documento, referencia: 'ref-2', delCliente: false }]);
    expect(opciones.map((o) => [o.valor, 'grupo' in o ? o.grupo : null])).toEqual([
      ['', null],
      ['ref-1', 'De este comprador'],
      ['ref-2', 'Recientes'],
    ]);
    expect(textoDelDocumento(documento)).not.toContain('Q');
  });
});
