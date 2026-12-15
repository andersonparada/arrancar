import { describe, expect, it } from 'vitest';
import { datosDeDocumento, documentoNuevo, erroresDeDocumento } from './edicion-de-documento';

describe('edición del documento de respaldo', () => {
  it('pide clase, número, fecha y quién lo emitió', () => {
    const errores = erroresDeDocumento({ ...documentoNuevo('2026-01-01'), fecha: '' });
    expect(Object.keys(errores).sort()).toEqual(['clase', 'emitidoPor', 'fecha', 'numero']);
  });
  it('no manda nada mientras falte algo', () => {
    expect(datosDeDocumento(documentoNuevo('2026-01-01'))).toBeNull();
  });
});
