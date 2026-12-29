import { describe, expect, it } from 'vitest';
import { enBase64, esperaParaReenviar, problemasDeLaResolucion } from './resolucion-de-solicitud';

const xml = { name: 'factura.XML', size: 2000 };

describe('lo que se escribe al resolver', () => {
  it('pide el archivo solo para «sí salió», y que sea un XML que quepa', () => {
    const revisar = (archivo: typeof xml | null) =>
      problemasDeLaResolucion({ motivo: '', archivo }, { obligatorio: false, adjunto: 'xml' }).xml;

    expect(revisar(null)).toContain('Elija');
    expect(revisar({ name: 'factura.pdf', size: 1 })).toContain('no es un XML');
    expect(revisar({ name: 'x.xml', size: 2_000_000 })).toContain('1 MB');
    expect(revisar(xml)).toBeUndefined();
  });

  it('el motivo es obligatorio para quien facturó, y nunca de menos de 5 letras', () => {
    const revisar = (motivo: string, obligatorio: boolean) =>
      problemasDeLaResolucion({ motivo, archivo: null }, { obligatorio }).motivo;

    expect(revisar(' ', true)).toContain('facturó usted');
    expect(revisar('', false)).toBeUndefined();
    expect(revisar('ya', false)).toContain('más');
    expect(revisar('Ya la busqué', true)).toBeUndefined();
  });

  it('la anulación pide la constancia, en PDF o foto, y habla de quien la pidió', () => {
    const revisar = (name: string | null, size = 10) =>
      problemasDeLaResolucion(
        { motivo: '', archivo: name ? { name, size } : null },
        { obligatorio: true, adjunto: 'constancia', anulacion: true },
      );

    expect(revisar(null).constancia).toContain('Elija');
    expect(revisar('a.xml').constancia).toContain('PDF o una foto');
    expect(revisar('a.PDF', 6_000_000).constancia).toContain('5 MB');
    expect(revisar('foto.jpg').constancia).toBeUndefined();
    expect(revisar('foto.jpg').motivo).toContain('usted pidió la anulación');
  });

  it('manda los bytes tal cual y dice si todavía hay que esperar', () => {
    expect(atob(enBase64(new TextEncoder().encode('<a/>').buffer))).toBe('<a/>');
    const ahora = new Date('2026-12-28T14:00:00Z');
    expect(esperaParaReenviar('2026-12-28T14:05:00Z', ahora)).toBe('2026-12-28T14:05:00Z');
    expect(esperaParaReenviar('2026-12-28T13:05:00Z', ahora)).toBeNull();
    expect(esperaParaReenviar(null, ahora)).toBeNull();
  });
});
