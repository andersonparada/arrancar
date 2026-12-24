import { describe, expect, it } from 'vitest';
import type { Perdida } from '../../servicios/perdidas.api';
import {
  actaNueva,
  declaracionDelActa,
  ayudasDelActa,
  opcionesDeSoporteDelActa,
  problemaDelActa,
  puedeEscribirReferencia,
  puedeSubirActa,
  resumenDelActa,
} from './edicion-de-acta';

const perdida = (cambios: Partial<Perdida> = {}) =>
  ({ anio: 2026, numero: 2, soporte: 'ninguno', tieneActa: false, ...cambios }) as Perdida;

const archivo = (type: string, size = 100) => ({ type, size, name: 'acta' }) as File;

describe('el acta de una pérdida', () => {
  it('se abre sin archivo y sin cambiar el soporte', () => {
    expect(actaNueva(perdida())).toMatchObject({ abierta: true, archivo: null, soporte: null, referencia: '' });
    expect(actaNueva().abierta).toBe(false);
  });

  it('con acta o denuncia no ofrece bajar a informe técnico', () => {
    const valores = (actual: Perdida['soporte']) => opcionesDeSoporteDelActa(actual, true).map(({ valor }) => valor);
    expect(valores('ninguno')).toEqual([null, 'acta_de_la_sat', 'acta_notarial', 'denuncia', 'informe_tecnico']);
    expect(valores('denuncia')).toEqual([null, 'acta_de_la_sat', 'acta_notarial', 'denuncia']);
  });

  it('dice cómo corregir el archivo', () => {
    expect(problemaDelActa(null)).toMatch(/Elija/);
    expect(problemaDelActa(archivo('image/heic'))).toMatch(/JPEG/);
    expect(problemaDelActa(archivo('application/pdf'))).toBeNull();
  });

  it('solo manda lo que se declaró', () => {
    expect(declaracionDelActa(actaNueva(perdida()))).toEqual({});
    expect(declaracionDelActa({ ...actaNueva(perdida()), soporte: 'denuncia', referencia: ' 45 ' })).toEqual({
      soporte: 'denuncia',
      referencia: '45',
    });
  });

  it('sin poder anular solo ofrece lo que no cambia la contabilidad', () => {
    const valores = (actual: Perdida['soporte']) => opcionesDeSoporteDelActa(actual, false).map(({ valor }) => valor);
    expect(valores('ninguno')).toEqual([null, 'informe_tecnico']);
    expect(valores('informe_tecnico')).toEqual([null]);
    expect(valores('denuncia')).toEqual([null]);
    const escrita = actaNueva(perdida({ referenciaDelSoporte: 'A-1' }));
    expect(puedeEscribirReferencia(escrita)).toBe(false);
    expect(puedeEscribirReferencia({ ...escrita, puedeAnular: true })).toBe(true);
    expect(puedeEscribirReferencia(actaNueva(perdida()))).toBe(true);
  });

  it('adjunta quien registra mientras no haya documento; reemplaza quien anula', () => {
    const vigente = perdida({ estado: 'vigente' });
    const conDocumento = perdida({ estado: 'vigente', tieneActa: true });
    const soloCrear = { crear: true, anular: false };
    const soloAnular = { crear: false, anular: true };

    expect(puedeSubirActa(vigente, soloCrear)).toBe(true);
    expect(puedeSubirActa(conDocumento, soloCrear)).toBe(false);
    expect(puedeSubirActa(conDocumento, soloAnular)).toBe(true);
    expect(puedeSubirActa(vigente, { crear: false, anular: false })).toBe(false);
    expect(puedeSubirActa(perdida({ estado: 'anulada' }), soloAnular)).toBe(false);
  });

  it('ayuda a juntar el documento y avisa que no se puede bajar a sin acta', () => {
    const nueva = actaNueva(perdida(), true);
    expect(ayudasDelActa(nueva)).toEqual([expect.stringContaining('un solo PDF')]);
    expect(ayudasDelActa({ ...nueva, soporte: 'denuncia' })[1]).toMatch(/sin acta/);
  });

  it('avisa del reemplazo y de lo que pasa al ganar acta, según el año de la pérdida', () => {
    const texto = (edicion: ReturnType<typeof actaNueva>, hoy = '2026-12-31') => resumenDelActa(edicion, hoy).join(' ');
    const nueva = actaNueva(perdida({ fecha: '2026-03-01' }), true);
    const conSoporte = { ...nueva, soporte: 'acta_notarial' as const };

    expect(texto(nueva)).toMatch(/no quitar/);
    expect(texto(nueva)).not.toMatch(/reclasifica|ISR/);
    expect(texto(conSoporte)).toMatch(/se reclasifica en este año.*puede no servir para el ISR/);
    expect(texto(conSoporte, '2027-01-01')).toMatch(
      /es de 2026: avise a su contador.*rectificar.*la de este año no cambia.*ISR/,
    );
    const conActa = actaNueva(perdida({ tieneActa: true, soporte: 'denuncia' }), true);
    expect(texto({ ...conActa, soporte: 'acta_notarial' })).toMatch(/no se borra/);
    expect(texto({ ...conActa, soporte: 'acta_notarial' })).not.toMatch(/reclasifica/);
    expect(texto(conSoporte)).not.toMatch(/deducible/);
  });
});
