import { describe, expect, it } from 'vitest';
import { avisoDeFacturaEspecial, avisosFiscalesDeBaja } from './avisos-fiscales-de-baja.js';
import { exigirDatosComunes, exigirPositivo, exigirTextoCorto } from './reglas-de-compras-y-ventas.js';
import { soporteDeBaja } from './soporte-de-baja.js';
import { diasEntre, situacionDelDocumento } from './venta-sin-documento.js';

import { CompraInvalida as Fallo } from './errores-de-salidas.js';

describe('soporte de una baja', () => {
  it('la muerte pide acta notarial o informe veterinario; el acta administrativa es débil', () => {
    const muerte = { tipo: 'muerte' as const, causa: 'enfermedad' as const };

    expect(soporteDeBaja(muerte, [])).toBe('sin_soporte');
    expect(soporteDeBaja(muerte, ['acta_administrativa'])).toBe('debil');
    expect(soporteDeBaja(muerte, ['acta_administrativa', 'informe_veterinario'])).toBe('suficiente');
  });

  it('el robo pide la certificación de la denuncia y el sacrificio sanitario la orden del MAGA', () => {
    expect(soporteDeBaja({ tipo: 'robo', causa: null }, ['certificacion_de_denuncia'])).toBe('suficiente');
    expect(soporteDeBaja({ tipo: 'robo', causa: null }, ['acta_notarial'])).toBe('debil');
    const sanitario = { tipo: 'muerte' as const, causa: 'sacrificio_sanitario' as const };
    expect(soporteDeBaja(sanitario, ['orden_o_acta_del_maga'])).toBe('suficiente');
  });

  it('las demás bajas no piden soporte', () => {
    expect(soporteDeBaja({ tipo: 'consumo_interno', causa: null }, [])).toBe('no_aplica');
    expect(soporteDeBaja({ tipo: 'venta', causa: null }, [])).toBe('no_aplica');
  });
});

describe('avisos fiscales', () => {
  it('la muerte sin soporte da un solo aviso, sin citar la ley, y marca el IVA solo en el régimen general', () => {
    const baja = { tipo: 'muerte' as const, soporte: 'sin_soporte' as const };
    const [unico, ...resto] = avisosFiscalesDeBaja({ ...baja, regimenGeneral: true });

    expect(resto).toEqual([]);
    expect(unico?.codigo).toBe('iva_por_faltante');
    expect(unico?.mensaje).toContain('avise a su contador');
    expect(unico?.mensaje).not.toContain('art.');
    expect(avisosFiscalesDeBaja({ ...baja, regimenGeneral: false })[0]?.codigo).toBe('perdida_sin_soporte');
  });

  it('el robo sin soporte avisa de la deducción y, en el régimen general, del IVA por faltante', () => {
    const baja = { tipo: 'robo' as const, soporte: 'sin_soporte' as const };

    const general = avisosFiscalesDeBaja({ ...baja, regimenGeneral: true }).map((a) => a.codigo);
    const otro = avisosFiscalesDeBaja({ ...baja, regimenGeneral: false }).map((a) => a.codigo);

    expect(general).toEqual(['perdida_sin_soporte', 'iva_por_faltante']);
    expect(otro).toEqual(['perdida_sin_soporte']);
  });

  it('con soporte suficiente la muerte no avisa y la donación avisa que no es deducible', () => {
    expect(avisosFiscalesDeBaja({ tipo: 'muerte', soporte: 'suficiente', regimenGeneral: true })).toEqual([]);
    const donacion = avisosFiscalesDeBaja({ tipo: 'donacion', soporte: 'no_aplica', regimenGeneral: false });
    expect(donacion.map((a) => a.codigo)).toEqual(['donacion_no_deducible']);
  });

  it('el consumo interno avisa solo en el régimen general y la venta nunca avisa', () => {
    const consumo = { tipo: 'consumo_interno' as const, soporte: 'no_aplica' as const };
    expect(avisosFiscalesDeBaja({ ...consumo, regimenGeneral: true })).toHaveLength(1);
    expect(avisosFiscalesDeBaja({ ...consumo, regimenGeneral: false })).toEqual([]);
    expect(avisosFiscalesDeBaja({ tipo: 'venta', soporte: 'no_aplica', regimenGeneral: true })).toEqual([]);
  });

  it('sin línea del libro avisa en cualquier régimen, sin tasas y remitiendo al contador', () => {
    const aviso = avisoDeFacturaEspecial({ conLineaDelLibro: false });

    expect(aviso).toContain('pregunte a su contador si procede una factura especial');
    expect(aviso).not.toContain('%');
    expect(avisoDeFacturaEspecial({ conLineaDelLibro: true })).toBeNull();
  });
});

describe('ventas sin documento', () => {
  const venta = { fecha: '2026-03-01', estado: 'vigente' as const, documentoDeVentaId: null, documentoAnulado: false };

  it('cuenta los días entre fechas', () => {
    expect(diasEntre('2026-03-01', '2026-03-16')).toBe(15);
    expect(diasEntre('2026-03-16', '2026-03-01')).toBe(-15);
  });

  it('el día de la venta todavía no avisa, desde el siguiente sí y a los días del plazo pasa a rojo', () => {
    expect(situacionDelDocumento(venta, '2026-03-01', 15).sinDocumento).toBe(false);
    expect(situacionDelDocumento(venta, '2026-03-02', 15)).toEqual({
      sinDocumento: true,
      diasSinDocumento: 1,
      enRojo: false,
    });
    expect(situacionDelDocumento(venta, '2026-03-16', 15).enRojo).toBe(true);
  });

  it('una venta con documento vigente no falta, pero con el documento anulado vuelve a faltar', () => {
    const ligada = { ...venta, documentoDeVentaId: 'doc-1' };
    expect(situacionDelDocumento(ligada, '2026-04-01', 15).sinDocumento).toBe(false);
    expect(situacionDelDocumento({ ...ligada, documentoAnulado: true }, '2026-04-01', 15).sinDocumento).toBe(true);
    expect(situacionDelDocumento({ ...venta, estado: 'anulado' }, '2026-04-01', 15).sinDocumento).toBe(false);
  });
});

describe('reglas de compras y ventas', () => {
  it('el número debe ser positivo y el texto de largo razonable', () => {
    expect(() => exigirPositivo('0', 'Peso', Fallo)).toThrow(Fallo);
    expect(() => exigirPositivo('12.5', 'Peso', Fallo)).not.toThrow();
    expect(() => exigirTextoCorto(' a', { maximo: 10, campo: 'Guía' }, Fallo)).toThrow(Fallo);
    expect(() => exigirTextoCorto(null, { maximo: 10, campo: 'Guía' }, Fallo)).not.toThrow();
  });

  it('el precio y la moneda se dan juntos', () => {
    const datos = {
      cabezas: 2,
      pesoTotalKg: null,
      precioTotal: '100.00',
      moneda: null,
      guiaDeMovilizacion: null,
      fechaDeLaGuia: null,
      observaciones: null,
    };

    expect(() => exigirDatosComunes(datos, Fallo)).toThrow(Fallo);
    expect(() => exigirDatosComunes({ ...datos, moneda: 'GTQ' }, Fallo)).not.toThrow();
    expect(() => exigirDatosComunes({ ...datos, cabezas: 0, moneda: 'GTQ' }, Fallo)).toThrow(Fallo);
  });
});
