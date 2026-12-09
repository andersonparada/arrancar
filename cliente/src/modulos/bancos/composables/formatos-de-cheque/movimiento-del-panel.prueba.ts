import { describe, expect, it } from 'vitest';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import { PIXELES_POR_MM } from './estilos-de-impresion-de-cheque';
import { arrastrarAncho, medidaDelCampo, usarMedidaDeAbajo } from './movimiento-de-campos';

describe('arrastrarAncho (el tirador)', () => {
  it('suma el recorrido redondeado a 0,5 mm al ancho del inicio', () => {
    const formato = formatoDeEjemplo();
    const ancho = arrastrarAncho({ formato, clave: 'beneficiario' }, PIXELES_POR_MM * 10.3, 1);
    expect(ancho.beneficiario.anchoMm).toBe(115.5);
  });

  it('con zoom de 200 % cada milímetro cuesta el doble de píxeles', () => {
    const formato = formatoDeEjemplo();
    const ancho = arrastrarAncho({ formato, clave: 'beneficiario' }, PIXELES_POR_MM * 10, 2);
    expect(ancho.beneficiario.anchoMm).toBe(110);
  });

  it('no baja de 1 mm y no cambia el formato del inicio', () => {
    const formato = formatoDeEjemplo();
    const ancho = arrastrarAncho({ formato, clave: 'beneficiario' }, -PIXELES_POR_MM * 500, 1);
    expect(ancho.beneficiario.anchoMm).toBe(1);
    expect(formato.beneficiario.anchoMm).toBe(105);
  });
});

describe('medidaDelCampo', () => {
  it('lee la medida o dice que no hay', () => {
    const formato = formatoDeEjemplo();
    expect(medidaDelCampo(formato, 'beneficiario', 'xMm')).toBe(25);
    expect(medidaDelCampo(formato, 'beneficiario', 'tamanoPt')).toBeUndefined();
    expect(medidaDelCampo(formato, 'talonFecha', 'xMm')).toBeUndefined();
  });
});

describe('usarMedidaDeAbajo («Usar el de la base»)', () => {
  it('devuelve la medida al valor de la capa de abajo, tal cual (sin redondear)', () => {
    const base = formatoDeEjemplo();
    base.beneficiario.xMm = 25.25;
    const editado = formatoDeEjemplo();
    editado.beneficiario.xMm = 30;
    const vuelto = usarMedidaDeAbajo(editado, base, { clave: 'beneficiario', medida: 'xMm' });
    expect(vuelto.beneficiario.xMm).toBe(25.25);
    expect(editado.beneficiario.xMm).toBe(30);
  });

  it('si abajo la letra es la del formato, el campo deja de tener letra propia', () => {
    const base = formatoDeEjemplo();
    const editado = formatoDeEjemplo();
    editado.beneficiario.tamanoPt = 12;
    const vuelto = usarMedidaDeAbajo(editado, base, { clave: 'beneficiario', medida: 'tamanoPt' });
    expect('tamanoPt' in vuelto.beneficiario).toBe(false);
  });

  it('un campo que no existe deja el formato igual', () => {
    const base = formatoDeEjemplo();
    const editado = formatoDeEjemplo();
    expect(usarMedidaDeAbajo(editado, base, { clave: 'talonFecha', medida: 'xMm' })).toBe(editado);
  });
});
