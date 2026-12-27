import { describe, expect, it } from 'vitest';
import type { Controles } from '../../servicios/controles.api';
import {
  datosDeControles,
  edicionDe,
  solicitudDeControles,
  topesQueSuben,
  OPCIONES_DE_LOTE_VENCIDO,
} from './edicion-de-controles';

const controles: Controles = {
  topeDeDescuentoSinPermiso: 5,
  topeMaximoDeDescuento: 20,
  topeDeGasto: '100.00',
  topeDeCobroDirecto: '0.00',
  minutosDeBloqueo: 5,
  sinExistencia: 'descarga_pendiente',
  loteVencido: 'bloquear',
  alExcederElLimiteDeCredito: 'pedir_permiso',
  arqueoCiego: 'segun_usuarios',
  toleranciaDeCierre: '2.50',
  montoDeDevolucionSinAutorizacion: '0.00',
  diasParaAceptarDevoluciones: null,
};

describe('pantalla de controles de ventas y caja', () => {
  it('lo que se abre se manda igual si no se cambia nada', () => {
    expect(datosDeControles(edicionDe(controles))).toEqual(controles);
  });

  it('los números se mandan como números y los montos como texto', () => {
    const edicion = { ...edicionDe(controles), minutosDeBloqueo: '10', topeDeGasto: ' 75.5 ' };
    expect(datosDeControles(edicion)).toMatchObject({ minutosDeBloqueo: 10, topeDeGasto: '75.5' });
  });

  it('los montos que Vue entrega como número (campo numérico) también se mandan como texto', () => {
    const edicion = { ...edicionDe(controles), topeDeGasto: 75.5, toleranciaDeCierre: 3 };
    expect(datosDeControles(edicion)).toMatchObject({ topeDeGasto: '75.5', toleranciaDeCierre: '3' });
  });

  it('un porcentaje vacío no se manda como cero: queda sin número para que el servidor lo señale', () => {
    const edicion = { ...edicionDe(controles), topeMaximoDeDescuento: '' };
    expect(datosDeControles(edicion).topeMaximoDeDescuento).toBeNaN();
  });
});

describe('las devoluciones de ventas', () => {
  it('sin plazo se manda nulo y con días, el número', () => {
    const edicion = edicionDe(controles);
    expect(datosDeControles(edicion).diasParaAceptarDevoluciones).toBeNull();
    expect(datosDeControles({ ...edicion, diasParaAceptarDevoluciones: '30' }).diasParaAceptarDevoluciones).toBe(30);
  });

  it('subir lo que no pide otra persona es subir un tope', () => {
    const guardado = edicionDe(controles);
    const topes = topesQueSuben(guardado, { ...guardado, montoDeDevolucionSinAutorizacion: '100' });
    expect(topes.map((tope) => tope.etiqueta)).toEqual(['Devolución sin otra persona']);
  });
});

describe('el motivo del cambio', () => {
  it('viaja solo si se escribió', () => {
    expect(solicitudDeControles(edicionDe(controles), '  ')).not.toHaveProperty('motivo');
    expect(solicitudDeControles(edicionDe(controles), ' Lo pidió el dueño ').motivo).toBe('Lo pidió el dueño');
  });
});

describe('las opciones de «Lotes vencidos»', () => {
  it('solo hablan de vender: nunca de botar el lote ni de usarlo en la empresa', () => {
    expect(OPCIONES_DE_LOTE_VENCIDO).toEqual({
      bloquear: 'No dejar vender lotes vencidos',
      autorizar:
        'Dejar venderlos con la autorización de otra persona (alimento para animales, reproceso o reciclaje; nunca al público)',
    });
  });
});

describe('subir un tope', () => {
  const guardado = edicionDe(controles);

  it('resume solo los que suben, de cuánto a cuánto', () => {
    const edicion = { ...guardado, topeDeCobroDirecto: 500, topeDeGasto: '50' };

    expect(topesQueSuben(guardado, edicion)).toEqual([
      { etiqueta: 'Cobro sin caja ni banco sin otra persona', antes: '0.00', despues: '500' },
    ]);
  });

  it('la segunda persona viaja solo si el servidor la pidió y está completa', () => {
    const escrita = { usuario: ' encargado ', contrasena: 'x', pedida: true };

    expect(solicitudDeControles(guardado, '', escrita).segundaPersona).toEqual({
      usuario: 'encargado',
      contrasena: 'x',
    });
    expect(solicitudDeControles(guardado, '', { ...escrita, pedida: false })).not.toHaveProperty('segundaPersona');
    expect(solicitudDeControles(guardado, '', { ...escrita, contrasena: '' })).not.toHaveProperty('segundaPersona');
  });
});
