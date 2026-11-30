import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  avisoDelTipoAnterior,
  diferenciaConLaReferencia,
  requiereConfirmacion,
  textoDelTipo,
  tipoEscritoTrasLaConsulta,
  type TipoVigenteDeLaOperacion,
} from './tipo-de-la-operacion';

beforeEach(() => setActivePinia(createPinia()));

const base: TipoVigenteDeLaOperacion = {
  moneda: 'USD',
  fecha: '2026-11-20',
  fechaDelTipo: '2026-11-20',
  referencia: '7.64489000',
  origen: 'banguat',
  exacto: true,
  motivoDelAnterior: null,
  utilizable: true,
};

describe('textoDelTipo', () => {
  it('muestra tipo, origen y fecha', () => {
    expect(textoDelTipo(base)).toBe('Tipo de cambio: Q 7.64489 (Banguat, 20/11/2026)');
  });
  it('dice cómo corregir si no hay tipo', () => {
    const texto = textoDelTipo({ ...base, utilizable: false, referencia: null });
    expect(texto).toContain('Pide a soporte');
  });
});

describe('tipo anterior', () => {
  const anterior = {
    ...base,
    exacto: false,
    fechaDelTipo: '2026-11-18',
    motivoDelAnterior: 'falta_publicacion' as const,
  };
  it('pide confirmación y avisa cuando faltó la publicación', () => {
    expect(requiereConfirmacion(anterior)).toBe(true);
    expect(avisoDelTipoAnterior(anterior)).toContain('se usó el del 18/11/2026 (Q 7.64489)');
  });
  it('un día sin cálculo no pide nada', () => {
    const fin = { ...anterior, motivoDelAnterior: 'dia_sin_calculo' as const };
    expect(requiereConfirmacion(fin)).toBe(false);
    expect(avisoDelTipoAnterior(fin)).toBeNull();
  });
  it('un tipo exacto no avisa', () => {
    expect(requiereConfirmacion(base)).toBe(false);
    expect(avisoDelTipoAnterior(base)).toBeNull();
  });
});

describe('diferenciaConLaReferencia', () => {
  it('calcula el porcentaje con signo', () => {
    expect(diferenciaConLaReferencia('7.7', '7.5')).toBe('+2.7 %');
    expect(diferenciaConLaReferencia('7.4', '7.5')).toBe('-1.3 %');
    expect(diferenciaConLaReferencia('7.5', '7.5')).toBe('0.0 %');
  });
  it('sin tipo válido no calcula', () => {
    expect(diferenciaConLaReferencia('', '7.5')).toBeNull();
    expect(diferenciaConLaReferencia('7.5', null)).toBeNull();
  });
});

describe('tipoEscritoTrasLaConsulta', () => {
  it('llena con la referencia si el campo está vacío', () => {
    expect(tipoEscritoTrasLaConsulta('', null, '7.64489')).toBe('7.64489');
  });
  it('sigue a la referencia si nadie tocó el campo', () => {
    expect(tipoEscritoTrasLaConsulta('7.64489', '7.64489', '7.65000')).toBe('7.65000');
  });
  it('respeta el tipo que escribió el operador o que ya traía guardado', () => {
    expect(tipoEscritoTrasLaConsulta('7.70', '7.64489', '7.65000')).toBe('7.70');
    expect(tipoEscritoTrasLaConsulta('7.70', null, '7.65000')).toBe('7.70');
  });
  it('sin referencia nueva no cambia nada', () => {
    expect(tipoEscritoTrasLaConsulta('7.70', null, null)).toBe('7.70');
  });
});
