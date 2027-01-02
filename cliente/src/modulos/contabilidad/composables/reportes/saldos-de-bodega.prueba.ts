import { describe, expect, it } from 'vitest';
import { avisosDeSaldosDeBodega, tituloSinCasos } from './saldos-de-bodega';

const nada = { esperanLaApertura: 0, cargaCerrada: false, saldosFueraDeLaApertura: 0 };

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
        '2 registros del saldo inicial de bodega esperan la apertura y todavía no están en los libros. Falta armarla: revise “Enlaces contables” y el inicio de la contabilidad.',
      deAtencion: true,
    });
    expect(avisosDeSaldosDeBodega({ ...nada, esperanLaApertura: 1, cargaCerrada: true })[0]!.texto).toContain(
      'todavía no está en los libros',
    );
  });

  it('dice lo que quedó fuera de una apertura armada sin Inventarios', () => {
    const [aviso] = avisosDeSaldosDeBodega({ ...nada, saldosFueraDeLaApertura: 1 });

    expect(aviso!.texto).toContain('1 saldo inicial de bodega que no entró en la apertura');
    expect(aviso!.deAtencion).toBe(true);
  });
});
