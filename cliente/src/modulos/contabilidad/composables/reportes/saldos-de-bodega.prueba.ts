import { describe, expect, it } from 'vitest';
import { avisosDeSaldosDeBodega, tituloSinCasos } from './saldos-de-bodega';

const nada = { esperanLaApertura: 0, cargaCerrada: false, avisoDeSaldosFuera: null };

describe('los saldos de bodega en «Hechos sin partida»', () => {
  it('sin nada que decir, la lista vacía dice que no falta nada', () => {
    expect(avisosDeSaldosDeBodega(nada)).toEqual([]);
    expect(tituloSinCasos(nada)).toBe('No falta nada por contabilizar');
  });

  it('con la carga abierta no pide hacer nada', () => {
    expect(avisosDeSaldosDeBodega({ ...nada, esperanLaApertura: 1 })).toEqual([
      {
        texto:
          '1 registro del saldo inicial de bodega espera la apertura. No tiene que hacer nada con él: entra al cerrar la carga inicial.',
        deAtencion: false,
      },
    ]);
    expect(avisosDeSaldosDeBodega({ ...nada, esperanLaApertura: 2 })[0]!.texto).toContain(
      'con ellos: entran al cerrar',
    );
    expect(tituloSinCasos({ ...nada, esperanLaApertura: 1 })).not.toContain('No falta nada');
  });

  it('con la carga cerrada y sin apertura avisa que no están en los libros', () => {
    const [aviso] = avisosDeSaldosDeBodega({ ...nada, esperanLaApertura: 2, cargaCerrada: true });

    expect(aviso).toEqual({
      texto:
        '2 registros del saldo inicial de bodega esperan la apertura y todavía no están en los libros. Ármela en «Inicio de la contabilidad», con «Armar las aperturas». Si no se puede, revise «Enlaces contables».',
      deAtencion: true,
    });
    expect(avisosDeSaldosDeBodega({ ...nada, esperanLaApertura: 1, cargaCerrada: true })[0]!.texto).toBe(
      '1 registro del saldo inicial de bodega espera la apertura y todavía no está en los libros. Ármela en «Inicio de la contabilidad», con «Armar las aperturas». Si no se puede, revise «Enlaces contables».',
    );
  });

  it('muestra tal cual el aviso de lo que quedó fuera de la apertura', () => {
    expect(avisosDeSaldosDeBodega({ ...nada, avisoDeSaldosFuera: 'Hay 1 saldo que no entró.' })).toEqual([
      { texto: 'Hay 1 saldo que no entró.', deAtencion: true },
    ]);
  });
});
