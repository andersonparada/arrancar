import { nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import { HistorialDelFormato } from './historial-del-formato';

function armar() {
  const formato = ref<FormatoDeCheque>(formatoDeEjemplo());
  const historial = new HistorialDelFormato(formato);
  const con = (xMm: number): FormatoDeCheque => ({
    ...formatoDeEjemplo(),
    beneficiario: { ...formatoDeEjemplo().beneficiario, xMm },
  });
  return { formato, historial, con };
}

describe('HistorialDelFormato', () => {
  it('aplicar cambia el formato del formulario y deja deshacer', () => {
    const { formato, historial, con } = armar();
    expect(historial.aplicar(con(30))).toBe(true);
    expect(formato.value.beneficiario.xMm).toBe(30);
    expect(historial.puedeDeshacer).toBe(true);
    historial.deshacer();
    expect(formato.value.beneficiario.xMm).toBe(25);
    expect(historial.puedeRehacer).toBe(true);
    historial.rehacer();
    expect(formato.value.beneficiario.xMm).toBe(30);
  });

  it('un cambio que deja todo igual no es un paso', () => {
    const { historial, con } = armar();
    expect(historial.aplicar(con(25))).toBe(false);
    expect(historial.puedeDeshacer).toBe(false);
  });

  it('el formato del formulario es otra copia: el historial no cambia si se toca', () => {
    const { formato, historial, con } = armar();
    historial.aplicar(con(30));
    expect(formato.value).not.toBe(historial.presente);
    expect(historial.presente.beneficiario.xMm).toBe(30);
  });

  it('pulsaciones seguidas del mismo campo se juntan en un solo paso', () => {
    const { historial, con } = armar();
    historial.aplicar(con(25.5), 'beneficiario');
    historial.aplicar(con(26), 'beneficiario');
    historial.aplicar(con(26.5), 'beneficiario');
    historial.deshacer();
    expect(historial.presente.beneficiario.xMm).toBe(25);
    expect(historial.puedeDeshacer).toBe(false);
  });

  it('un arrastre completo es un solo paso y la vista previa no entra al historial', () => {
    const { formato, historial, con } = armar();
    historial.previsualizar(con(27));
    historial.previsualizar(con(28));
    expect(formato.value.beneficiario.xMm).toBe(28);
    expect(historial.puedeDeshacer).toBe(false);
    historial.soltar(con(28));
    historial.deshacer();
    expect(formato.value.beneficiario.xMm).toBe(25);
    expect(historial.puedeDeshacer).toBe(false);
  });

  it('cancelar un arrastre (Esc) deja el campo donde estaba, sin pasos', async () => {
    const { formato, historial, con } = armar();
    historial.previsualizar(con(40));
    historial.soltar(null);
    await nextTick();
    expect(formato.value.beneficiario.xMm).toBe(25);
    expect(historial.puedeDeshacer).toBe(false);
  });

  it('lo que otra parte del formulario cambia en el lugar entra como un paso', async () => {
    const { formato, historial } = armar();
    formato.value.papel.anchoMm = 180;
    await nextTick();
    expect(historial.puedeDeshacer).toBe(true);
    historial.deshacer();
    expect(formato.value.papel.anchoMm).toBe(175);
  });

  it('vaciar deja lo de ahora como punto de partida', () => {
    const { historial, con } = armar();
    historial.aplicar(con(30));
    historial.vaciar();
    expect(historial.puedeDeshacer).toBe(false);
    expect(historial.presente.beneficiario.xMm).toBe(30);
  });
});
