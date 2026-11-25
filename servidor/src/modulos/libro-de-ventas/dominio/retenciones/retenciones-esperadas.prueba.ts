import { describe, expect, it } from 'vitest';
import { configuracionPorOmision } from '../../pruebas/dobles-de-retenciones.soporte.js';
import type { LineaCalculada } from '../calculo-de-lineas.js';
import type { PropiedadesFiscalesDeCliente } from '../datos-fiscales-de-cliente.js';
import type { RegimenDelMes } from '../regimen-de-la-empresa.js';
import type { TipoDeDocumento } from '../tipos-de-documento.js';
import { totalesDelDocumento } from '../totales-del-documento.js';
import { proponerRetenciones } from './retenciones-esperadas.js';

const GENERAL: RegimenDelMes = { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false };
const SIN_RETENER: PropiedadesFiscalesDeCliente = {
  agenteDeRetencionIva: 'ninguno',
  exportaProductosAgropecuarios: false,
  retieneIsr: false,
  retieneIvaAPequenoContribuyente: false,
};

/** Una línea gravada con IVA al 12 %: `base` en centavos. */
const linea = (base: number, cambios: Partial<LineaCalculada> = {}): LineaCalculada => ({
  orden: 1,
  conceptoDeIngresoId: 'concepto',
  tipo: 'bien',
  claseFiscal: 'gravada',
  descripcion: null,
  base,
  iva: Math.round(base * 0.12),
  otrosImpuestos: 0,
  total: base + Math.round(base * 0.12),
  ...cambios,
});

type Datos = {
  lineas?: LineaCalculada[];
  tipo?: TipoDeDocumento;
  regimen?: RegimenDelMes;
} & Partial<PropiedadesFiscalesDeCliente>;

const proponer = (datos: Datos) => {
  const lineas = datos.lineas ?? [linea(1_000_000)];
  return proponerRetenciones({
    tipo: datos.tipo ?? 'factura',
    regimen: datos.regimen ?? GENERAL,
    cliente: { ...SIN_RETENER, ...datos },
    totales: totalesDelDocumento(lineas),
    lineas,
    configuracion: configuracionPorOmision(),
  });
};

describe('IVA de un agente al régimen general', () => {
  it('un cliente que no es agente no retiene nada', () => {
    expect(proponer({})).toEqual([]);
  });

  it('el contribuyente especial y «otro» retienen el 15 % del IVA', () => {
    const especial = proponer({ agenteDeRetencionIva: 'contribuyente_especial' });
    const otro = proponer({ agenteDeRetencionIva: 'otro' });

    expect(especial).toEqual([{ regla: 'iva_contribuyente_especial', base: 120_000, porcentaje: 1500, monto: 18_000 }]);
    expect(otro).toEqual([{ regla: 'iva_otro_agente', base: 120_000, porcentaje: 1500, monto: 18_000 }]);
  });

  it('el sector público retiene el 25 % del IVA solo si el total llega al mínimo propio (Q30,000)', () => {
    const grande = proponer({ agenteDeRetencionIva: 'sector_publico', lineas: [linea(3_000_000)] });
    const chico = proponer({ agenteDeRetencionIva: 'sector_publico', lineas: [linea(1_000_000)] });

    expect(grande).toEqual([{ regla: 'iva_sector_publico', base: 360_000, porcentaje: 2500, monto: 90_000 }]);
    expect(chico).toEqual([]);
  });

  it('con el total bajo el mínimo (Q2,500) no se retiene, y con el total justo en el mínimo sí', () => {
    const justo = proponer({ agenteDeRetencionIva: 'otro', lineas: [linea(223_215, { iva: 26_785, total: 250_000 })] });
    const debajo = proponer({ agenteDeRetencionIva: 'otro', lineas: [linea(100_000)] });

    expect(justo).toHaveLength(1);
    expect(debajo).toEqual([]);
  });

  it('el exportador de productos agropecuarios retiene el 65 % de lo de bien y el 15 % del resto', () => {
    const lineas = [linea(1_000_000), linea(500_000, { orden: 2, tipo: 'servicio' })];

    const retenciones = proponer({ agenteDeRetencionIva: 'exportador', exportaProductosAgropecuarios: true, lineas });

    expect(retenciones).toEqual([
      { regla: 'iva_exportador_agropecuario', base: 120_000, porcentaje: 6500, monto: 78_000 },
      { regla: 'iva_exportador', base: 60_000, porcentaje: 1500, monto: 9_000 },
    ]);
  });

  it('el exportador sin la casilla agropecuaria retiene el 15 % de todo el IVA', () => {
    expect(proponer({ agenteDeRetencionIva: 'exportador' })).toEqual([
      { regla: 'iva_exportador', base: 120_000, porcentaje: 1500, monto: 18_000 },
    ]);
  });

  it('una empresa que también es agente de IVA no sufre retención de IVA (art. 9)', () => {
    const regimen = { ...GENERAL, esAgenteDeRetencionIva: true };

    expect(proponer({ agenteDeRetencionIva: 'sector_publico', lineas: [linea(3_000_000)], regimen })).toEqual([]);
  });

  it('una factura cambiaria también se retiene; el recibo, las notas y la factura especial no proponen nada', () => {
    expect(proponer({ agenteDeRetencionIva: 'otro', tipo: 'factura_cambiaria' })).toHaveLength(1);
    for (const tipo of [
      'recibo',
      'nota_de_credito',
      'nota_de_debito',
      'nota_de_abono',
      'factura_especial_recibida',
    ] as const) {
      expect(proponer({ agenteDeRetencionIva: 'otro', tipo })).toEqual([]);
    }
  });
});

describe('5 % al pequeño contribuyente', () => {
  const pequeno: RegimenDelMes = {
    regimenIva: 'pequeno_contribuyente',
    regimenIsr: null,
    esAgenteDeRetencionIva: false,
  };
  const exenta = (total: number) => linea(total, { iva: 0, total });
  const retiene = { agenteDeRetencionIva: 'otro' as const, retieneIvaAPequenoContribuyente: true };
  const factura = { regimen: pequeno, tipo: 'factura_pequeno_contribuyente' as const };

  it('retiene el 5 % del total cuando el total supera el umbral y el cliente es agente que lo retiene', () => {
    const retenciones = proponer({ ...retiene, ...factura, lineas: [exenta(1_000_000)] });

    expect(retenciones).toEqual([
      { regla: 'iva_pequeno_contribuyente', base: 1_000_000, porcentaje: 500, monto: 50_000 },
    ]);
  });

  it('un total justo en el umbral (Q2,500.00) no se retiene: debe superarlo', () => {
    const justo = proponer({ ...retiene, ...factura, lineas: [exenta(250_000)] });
    const arriba = proponer({ ...retiene, ...factura, lineas: [exenta(250_001)] });

    expect(justo).toEqual([]);
    expect(arriba).toHaveLength(1);
  });

  it('no retiene si el cliente no es agente o no marcó la casilla; tampoco el IVA general a un pequeño', () => {
    const base = { ...factura, lineas: [exenta(1_000_000)] };

    expect(proponer({ ...base, retieneIvaAPequenoContribuyente: true })).toEqual([]);
    expect(proponer({ ...base, agenteDeRetencionIva: 'otro' })).toEqual([]);
    expect(proponer({ ...base, agenteDeRetencionIva: 'sector_publico', tipo: 'factura' })).toEqual([]);
  });

  it('el pequeño contribuyente electrónico (derogado, solo histórico) también se retiene al 5 %', () => {
    const electronico = { ...pequeno, regimenIva: 'pequeno_contribuyente_electronico' } as const;

    const retenciones = proponer({
      ...retiene,
      regimen: electronico,
      tipo: 'factura_pequeno_contribuyente_electronico',
      lineas: [exenta(1_000_000)],
    });

    expect(retenciones).toHaveLength(1);
  });
});

describe('ISR del opcional simplificado', () => {
  const opcional: RegimenDelMes = {
    regimenIva: 'general',
    regimenIsr: 'opcional_simplificado',
    esAgenteDeRetencionIva: false,
  };

  it('retiene 5 % hasta Q30,000 y 7 % del excedente, sobre la base sin IVA', () => {
    const retenciones = proponer({ retieneIsr: true, regimen: opcional, lineas: [linea(4_000_000)] });

    expect(retenciones).toEqual([
      { regla: 'isr_opcional_simplificado', base: 4_000_000, porcentaje: null, monto: 150_000 + 70_000 },
    ]);
  });

  it('con la base bajo Q30,000 es solo el primer tramo', () => {
    expect(proponer({ retieneIsr: true, regimen: opcional, lineas: [linea(1_000_000)] })[0]?.monto).toBe(50_000);
  });

  it('no retiene si la base no supera el mínimo (Q2,500), si el cliente no retiene ISR o si la empresa no es opcional', () => {
    const justo = proponer({ retieneIsr: true, regimen: opcional, lineas: [linea(250_000)] });

    expect(justo).toEqual([]);
    expect(proponer({ regimen: opcional })).toEqual([]);
    expect(proponer({ retieneIsr: true })).toEqual([]);
  });

  it('el IVA y el ISR se proponen juntos si el cliente retiene los dos', () => {
    const retenciones = proponer({ retieneIsr: true, agenteDeRetencionIva: 'otro', regimen: opcional });

    expect(retenciones.map((retencion) => retencion.regla)).toEqual(['iva_otro_agente', 'isr_opcional_simplificado']);
  });
});

describe('regímenes sin retención', () => {
  it('primario y pecuario, no afiliado y los derogados no proponen nada aunque el cliente sea agente', () => {
    const datos = { agenteDeRetencionIva: 'sector_publico' as const, retieneIsr: true, lineas: [linea(5_000_000)] };
    for (const regimenIva of ['primario_pecuario', 'no_afiliado', 'contribuyente_agropecuario'] as const) {
      const regimen = { regimenIva, regimenIsr: null, esAgenteDeRetencionIva: false };
      expect(proponer({ ...datos, regimen, tipo: 'factura_primario_pecuario' })).toEqual([]);
      expect(proponer({ ...datos, regimen, tipo: 'recibo' })).toEqual([]);
    }
  });
});
