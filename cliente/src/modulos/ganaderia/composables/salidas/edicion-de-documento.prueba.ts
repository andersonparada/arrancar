import { describe, expect, it } from 'vitest';
import { datosDeDocumento, documentoNuevo, erroresDeDocumento } from './edicion-de-documento';

describe('edición del documento de respaldo', () => {
  it('pide clase, número, fecha y quién lo emitió', () => {
    const errores = erroresDeDocumento({ ...documentoNuevo('2026-01-01'), fecha: '' });
    expect(Object.keys(errores).sort()).toEqual(['clase', 'emitidoPor', 'fecha', 'numero']);
  });
  it('no deja agregar el papel con un archivo que no sirve', () => {
    const lleno = { clase: 'otro' as const, numero: '1', emitidoPor: 'Notario' };
    const archivo = new File(['x'], 'a.txt', { type: 'text/plain' });
    const edicion = { ...documentoNuevo('2026-01-01'), ...lleno, archivo };
    expect(erroresDeDocumento(edicion).archivo).toContain('PDF');
    expect(datosDeDocumento(edicion)).toBeNull();
  });
  it('no manda nada mientras falte algo', () => {
    expect(datosDeDocumento(documentoNuevo('2026-01-01'))).toBeNull();
  });
});
