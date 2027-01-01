import { describe, expect, it } from 'vitest';
import { despuesDeArmar, registradoTarde } from './momento-de-la-apertura.js';

const armada = new Date('2027-01-20T10:00:00Z');
const antes = new Date('2027-01-20T09:59:00Z');
const contexto = { aperturaArmadaEn: armada };

describe('si algo pasó después de armar la apertura', () => {
  it('por la hora, o por haberse procesado en línea con esa apertura ya armada', () => {
    expect(despuesDeArmar({ ocurridoEn: armada }, contexto)).toBe(true);
    expect(despuesDeArmar({ ocurridoEn: antes }, contexto)).toBe(false);
    expect(despuesDeArmar({ ocurridoEn: antes, aperturaVista: armada }, contexto)).toBe(true);
  });

  it('al rearmar lo visto deja de coincidir; sin apertura nada es posterior', () => {
    const rearmada = { aperturaArmadaEn: new Date('2027-02-01T10:00:00Z') };
    expect(despuesDeArmar({ ocurridoEn: antes, aperturaVista: armada }, rearmada)).toBe(false);
    expect(despuesDeArmar({ ocurridoEn: armada }, { aperturaArmadaEn: null })).toBe(false);
  });
});

describe('lo registrado tarde y anulado (CT-ORI-p)', () => {
  const en = (dia: string) => new Date(`2027-${dia}T10:00:00Z`);
  const vigente = (...armados: Date[]) => ({ aperturaArmadaEn: armados.at(-1)!, armadosDeLaApertura: armados });
  const anulacion = (dia: string) => ({ ocurridoEn: en(dia) });
  const conPartida = (anulada: Date | null, registrada = en('01-15')) => ({
    ocurridoEn: registrada,
    partidaAnuladaEn: anulada,
  });

  it('lo es si su partida seguía viva al anular el documento y un armado la anuló después', () => {
    expect(registradoTarde(conPartida(en('03-01')), anulacion('02-15'), vigente(en('01-01'), en('03-02')))).toBe(true);
  });

  it('lo es si se anuló con la carga reabierta, sin ningún armado desde que se anuló su partida', () => {
    expect(registradoTarde(conPartida(en('02-01')), anulacion('02-02'), vigente(en('01-01'), en('02-03')))).toBe(true);
  });

  it('no lo es si entre las dos anulaciones se armó: el contador ya la puso en la suya', () => {
    const armados = vigente(en('01-01'), en('02-02'), en('02-05'));

    expect(registradoTarde(conPartida(en('02-01')), anulacion('02-04'), armados)).toBe(false);
  });

  it('ni si se anula después del armado vigente, ni si su partida nunca se anuló', () => {
    expect(registradoTarde(conPartida(en('02-01')), anulacion('02-04'), vigente(en('01-01'), en('02-02')))).toBe(false);
    expect(registradoTarde(conPartida(null, en('01-15')), anulacion('02-02'), vigente(en('03-01')))).toBe(false);
  });

  it.each([
    ['con un armado anterior a ella', vigente(en('01-01'), en('03-01')), true],
    ['sin ningún armado anterior', vigente(en('03-01')), false],
    ['con un armado entre el alta y la anulación', vigente(en('01-01'), en('01-20'), en('03-01')), false],
  ])('sin haber tenido partida, %s', (_, armados, esperado) => {
    expect(registradoTarde(conPartida(null), anulacion('02-02'), armados)).toBe(esperado);
  });
});
