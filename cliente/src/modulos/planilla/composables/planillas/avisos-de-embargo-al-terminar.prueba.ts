import { describe, expect, it } from 'vitest';
import { textoDeAvisoDeRecibo } from './avisos-de-recibo';

describe('el aviso del embargo vigente al terminar la relación', () => {
  it('dice de qué expediente es, para no leer dos avisos iguales', () => {
    const texto = textoDeAvisoDeRecibo('embargo_activo_en_terminacion', { detalle: 'd1', expediente: '7-2026' });

    expect(texto).toMatch(/^Expediente 7-2026\. Tiene un embargo vigente/);
    expect(textoDeAvisoDeRecibo('embargo_activo_en_terminacion', { detalle: null })).toMatch(/^Tiene un embargo/);
  });
});
