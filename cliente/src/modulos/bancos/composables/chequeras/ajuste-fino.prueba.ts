import { describe, expect, it } from 'vitest';
import { formatoDeEjemplo } from '../formatos-de-cheque/ejemplos-de-formato';
import type { FormatoDeLaChequeraDetalle } from '../../servicios/tipos-de-formatos-de-cheque';
import {
  ajusteAGuardar,
  ajusteCambio,
  camposAjustables,
  edicionDelAjusteFino,
  moverElPapel,
  origenDelCampo,
  pasoDelAjuste,
  problemasDelAjusteFino,
  resumenDelAjuste,
} from './ajuste-fino';

function detalle(): FormatoDeLaChequeraDetalle {
  const base = formatoDeEjemplo();
  return {
    chequeraId: 'c1',
    nombre: 'Banrural',
    base: { clave: 'cheque_suelto', version: 1 },
    capas: { base, ajustesDeLaCuenta: {}, ajusteDeLaChequera: {} },
    resuelto: base,
    origenes: {},
    huella: 'v1:x',
    probado: false,
    motivoSinProbar: null,
    huerfanos: [],
    avisos: [],
  };
}

describe('el ajuste fino que se guarda', () => {
  it('sin cambios no se guarda nada', () => {
    expect(ajusteAGuardar(edicionDelAjusteFino(detalle()))).toEqual({});
  });

  it('mover la hoja entera guarda solo el desplazamiento', () => {
    const edicion = edicionDelAjusteFino(detalle());
    edicion.editado = moverElPapel(edicion.editado, { dxMm: 1.5, dyMm: -0.5 });
    expect(ajusteAGuardar(edicion)).toEqual({ desplazamiento: { xMm: 1.5, yMm: -0.5 } });
  });

  it('mover un dato guarda solo su medida y volver al valor de abajo lo quita', () => {
    const edicion = edicionDelAjusteFino(detalle());
    edicion.editado.beneficiario.xMm = 26;
    expect(ajusteAGuardar(edicion)).toEqual({ beneficiario: { xMm: 26 } });
    edicion.editado.beneficiario.xMm = 25;
    expect(ajusteAGuardar(edicion)).toEqual({});
  });

  it('no manda cambios de papel ni de forma', () => {
    const edicion = edicionDelAjusteFino(detalle());
    edicion.editado.papel.anchoMm = 200;
    edicion.editado.noNegociable.visible = false;
    expect(ajusteAGuardar(edicion)).toEqual({});
  });

  it('dice si cambió respecto de lo guardado', () => {
    const edicion = edicionDelAjusteFino(detalle());
    expect(ajusteCambio(edicion, {})).toBe(false);
    edicion.editado = moverElPapel(edicion.editado, { dxMm: 1, dyMm: 0 });
    expect(ajusteCambio(edicion, {})).toBe(true);
    expect(ajusteCambio(edicion, { desplazamiento: { xMm: 1 } })).toBe(false);
  });

  it('no se confunde por el orden de las llaves', () => {
    const edicion = edicionDelAjusteFino(detalle());
    edicion.editado.desplazamiento = { xMm: 1, yMm: 2 };
    expect(ajusteCambio(edicion, { desplazamiento: { yMm: 2, xMm: 1 } })).toBe(false);
  });
});

describe('mover y avisar', () => {
  it('mueve a un decimal sin tocar el original', () => {
    const original = formatoDeEjemplo();
    const movido = moverElPapel(original, { dxMm: 0.1, dyMm: 0.2 });
    expect(movido.desplazamiento).toEqual({ xMm: 0.1, yMm: 0.2 });
    expect(original.desplazamiento).toEqual({ xMm: 0, yMm: 0 });
    expect(moverElPapel(movido, { dxMm: 0.2, dyMm: 0 }).desplazamiento.xMm).toBe(0.3);
  });

  it('el paso es de 0,5 mm o de 5 mm', () => {
    expect(pasoDelAjuste(false)).toBe(0.5);
    expect(pasoDelAjuste(true)).toBe(5);
  });

  it('solo ofrece los datos que existen', () => {
    const claves = camposAjustables(formatoDeEjemplo()).map((campo) => campo.clave);
    expect(claves).toContain('beneficiario');
    expect(claves).not.toContain('talonFecha');
  });

  it('una medida vacía frena el guardado con el dato nombrado', () => {
    const formato = formatoDeEjemplo();
    formato.beneficiario.xMm = Number.NaN;
    expect(problemasDelAjusteFino(formato)).toEqual(['Beneficiario: escriba todas las medidas con números.']);
    const movido = formatoDeEjemplo();
    movido.desplazamiento.yMm = Number.NaN;
    expect(problemasDelAjusteFino(movido)[0]).toMatch(/toda la hoja/);
  });

  it('avisa del dato que se sale del papel y dice cómo corregir', () => {
    const formato = formatoDeEjemplo();
    formato.desplazamiento.xMm = 60;
    expect(problemasDelAjusteFino(formato)[0]).toMatch(/se sale del papel por derecha\. Muévalo hacia adentro/);
    expect(problemasDelAjusteFino(formatoDeEjemplo())).toEqual([]);
  });

  it('dice de qué capa sale la posición de un dato', () => {
    const ajustes = { cuenta: { beneficiario: { xMm: 30 } }, chequera: {} };
    expect(origenDelCampo('beneficiario', ajustes)).toBe('Sale del formato de la cuenta.');
    expect(origenDelCampo('montoEnNumeros', ajustes)).toBe('Sale de la base.');
    expect(origenDelCampo('beneficiario', { ...ajustes, chequera: { beneficiario: { yMm: 1 } } })).toBe(
      'Sale del ajuste de esta chequera.',
    );
  });

  it('resume el ajuste', () => {
    expect(resumenDelAjuste({})).toMatch(/Sin ajuste fino/);
    expect(resumenDelAjuste({ desplazamiento: { xMm: 1 } })).toBe('Tiene 1 cambio de posición propio.');
    expect(resumenDelAjuste({ desplazamiento: {}, beneficiario: {} })).toBe('Tiene 2 cambios de posición propios.');
  });
});
