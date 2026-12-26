import { describe, expect, it } from 'vitest';
import { problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { ACEPTAR_FOTO, SOLO_FOTO } from './reglas-de-archivos';

describe('reglas de los archivos de Ganadería', () => {
  it('la imagen del fierro no admite PDF y dice qué usar', () => {
    const pdf = { type: 'application/pdf', size: 10, name: 'a.pdf' };
    expect(problemaDelDocumento(pdf, SOLO_FOTO)).toContain('JPEG');
  });
  it('admite la foto del celular', () => {
    expect(problemaDelDocumento({ type: 'image/jpeg', size: 10, name: 'a.jpg' }, SOLO_FOTO)).toBeNull();
    expect(ACEPTAR_FOTO).toBe('image/jpeg,image/png,image/webp');
  });
});
