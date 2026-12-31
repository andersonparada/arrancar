import { describe, expect, it } from 'vitest';
import { enBase64, faltanEnElCierre, faltanEnLaSustituta, SUSTITUTA_VACIA } from './rechazada';

describe('lo que falta al resolver la rechazada', () => {
  it('la sustituta pide serie, número, autorización y fecha', () => {
    expect(Object.keys(faltanEnLaSustituta(SUSTITUTA_VACIA))).toEqual([
      'serie',
      'numero',
      'autorizacion',
      'fechaDeEmision',
    ]);
  });

  it('el cierre pide motivo y una constancia que sea PDF o foto de hasta 5 MB', () => {
    expect(Object.keys(faltanEnElCierre({ motivo: ' ', constancia: null }))).toEqual(['motivo', 'constancia']);
    expect(faltanEnElCierre({ motivo: 'x', constancia: new File(['a'], 'a.txt') }).constancia).toContain('PDF');
    expect(faltanEnElCierre({ motivo: 'x', constancia: new File(['a'], 'a.pdf') })).toEqual({});
  });

  it('convierte el archivo a base64', async () => {
    await expect(enBase64(new File(['hola'], 'a.pdf'))).resolves.toBe('aG9sYQ==');
  });
});
