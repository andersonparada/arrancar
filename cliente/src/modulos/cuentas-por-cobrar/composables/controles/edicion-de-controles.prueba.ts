import { describe, expect, it } from 'vitest';
import type { Controles } from '../../servicios/controles.api';
import { datosDeControles, edicionDe } from './edicion-de-controles';

const controles: Controles = {
  topeDeDescuentoSinPermiso: 5,
  topeMaximoDeDescuento: 20,
  topeDeGasto: '100.00',
  minutosDeBloqueo: 5,
  sinExistencia: 'descarga_pendiente',
  loteVencido: 'bloquear',
  alExcederElLimiteDeCredito: 'pedir_permiso',
  arqueoCiego: 'segun_usuarios',
  toleranciaDeCierre: '2.50',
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
