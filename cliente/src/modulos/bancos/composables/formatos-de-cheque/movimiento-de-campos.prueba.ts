import { describe, expect, it } from 'vitest';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import { PIXELES_POR_MM } from './estilos-de-impresion-de-cheque';
import {
  anuncioDeMovimiento,
  arrastrarCampo,
  cambiarAncho,
  moverCampo,
  pixelesAMm,
  ponerMedida,
  redondearAMedioMm,
} from './movimiento-de-campos';

describe('redondeo y píxeles', () => {
  it('redondea a múltiplos de 0.5 mm', () => {
    expect(redondearAMedioMm(25.2)).toBe(25);
    expect(redondearAMedioMm(25.3)).toBe(25.5);
    expect(redondearAMedioMm(25.74)).toBe(25.5);
    expect(redondearAMedioMm(25.76)).toBe(26);
  });

  it('divide los píxeles entre PIXELES_POR_MM por la escala', () => {
    expect(pixelesAMm(PIXELES_POR_MM * 2, 1)).toBeCloseTo(2, 6);
    expect(pixelesAMm(PIXELES_POR_MM * 2, 2)).toBeCloseTo(1, 6);
  });
});

describe('moverCampo', () => {
  it('mueve 0.5 mm y no cambia el formato original', () => {
    const formato = formatoDeEjemplo();
    const movido = moverCampo(formato, 'beneficiario', { dxMm: 0.5, dyMm: -0.5 });
    expect(movido.beneficiario).toMatchObject({ xMm: 25.5, yMm: 23.5 });
    expect(formato.beneficiario).toMatchObject({ xMm: 25, yMm: 24 });
  });

  it('mueve 5 mm', () => {
    expect(moverCampo(formatoDeEjemplo(), 'beneficiario', { dxMm: 5, dyMm: 0 }).beneficiario.xMm).toBe(30);
  });

  it('topa en el borde izquierdo y de arriba', () => {
    const movido = moverCampo(formatoDeEjemplo(), 'beneficiario', { dxMm: -100, dyMm: -100 });
    expect(movido.beneficiario).toMatchObject({ xMm: 0, yMm: 0 });
  });

  it('topa en el borde derecho y de abajo, con el ancho y el alto del renglón', () => {
    const movido = moverCampo(formatoDeEjemplo(), 'beneficiario', { dxMm: 500, dyMm: 500 });
    expect(movido.beneficiario.xMm).toBe(70);
    // alto = 10 pt × 0.3528 × 1.2 = 4.23 mm; 76 - 4.23 = 71.77 -> 71.7
    expect(movido.beneficiario.yMm).toBe(71.7);
  });

  it('el desplazamiento cuenta para el tope de la derecha y nunca deja posiciones negativas', () => {
    const formato = formatoDeEjemplo();
    formato.desplazamiento = { xMm: 2, yMm: 1 };
    const movido = moverCampo(formato, 'beneficiario', { dxMm: -100, dyMm: -100 });
    expect(movido.beneficiario).toMatchObject({ xMm: 0, yMm: 0 });
  });

  it('las flechas desde una medida de un decimal no dejan restos de coma flotante', () => {
    const formato = formatoDeEjemplo();
    formato.beneficiario.xMm = 0.8;
    formato.beneficiario.yMm = 5.1;
    const movido = moverCampo(formato, 'beneficiario', { dxMm: -0.5, dyMm: -5 });
    expect(movido.beneficiario).toMatchObject({ xMm: 0.3, yMm: 0.1 });
  });

  it('un campo que no se usa no cambia nada', () => {
    const formato = formatoDeEjemplo();
    expect(moverCampo(formato, 'talonFecha', { dxMm: 5, dyMm: 5 })).toBe(formato);
  });

  it('mueve la segunda línea de las letras', () => {
    const movido = moverCampo(formatoDeEjemplo(), 'montoEnLetras.segundaLinea', { dxMm: 0, dyMm: 0.5 });
    expect(movido.montoEnLetras.segundaLinea?.yMm).toBe(40.5);
  });
});

describe('arrastrarCampo', () => {
  const inicio = () => ({
    formato: formatoDeEjemplo(),
    clave: 'beneficiario',
    origen: { xMm: 25, yMm: 24 },
  });

  it('suma lo recorrido y redondea a 0.5 mm', () => {
    const recorrido = { x: PIXELES_POR_MM * 3.3, y: -PIXELES_POR_MM * 1.2 };
    const movido = arrastrarCampo(inicio(), recorrido, 1);
    expect(movido.beneficiario).toMatchObject({ xMm: 28.5, yMm: 23 });
  });

  it('con zoom, el mismo recorrido en píxeles es menos milímetros', () => {
    const movido = arrastrarCampo(inicio(), { x: PIXELES_POR_MM * 10, y: 0 }, 2);
    expect(movido.beneficiario.xMm).toBe(30);
  });

  it('un clic sin recorrido no toca una medida escrita a 0.1 mm', () => {
    const datos = { ...inicio(), origen: { xMm: 25.3, yMm: 24.1 } };
    datos.formato.beneficiario.xMm = 25.3;
    datos.formato.beneficiario.yMm = 24.1;
    const movido = arrastrarCampo(datos, { x: 0.1, y: 0 }, 1);
    expect(movido.beneficiario).toMatchObject({ xMm: 25.3, yMm: 24.1 });
  });

  it('topa en el borde', () => {
    expect(arrastrarCampo(inicio(), { x: -10000, y: 10000 }, 1).beneficiario).toMatchObject({ xMm: 0, yMm: 71.7 });
  });

  it('no modifica el formato del inicio (Esc solo vuelve a él)', () => {
    const datos = inicio();
    arrastrarCampo(datos, { x: 100, y: 100 }, 1);
    expect(datos.formato.beneficiario).toMatchObject({ xMm: 25, yMm: 24 });
  });
});

describe('cambiarAncho', () => {
  it('cambia 0.5 mm', () => {
    expect(cambiarAncho(formatoDeEjemplo(), 'beneficiario', 0.5).beneficiario.anchoMm).toBe(105.5);
  });

  it('el mínimo es 1 mm', () => {
    expect(cambiarAncho(formatoDeEjemplo(), 'beneficiario', -500).beneficiario.anchoMm).toBe(1);
  });

  it('no pasa del borde derecho del papel', () => {
    expect(cambiarAncho(formatoDeEjemplo(), 'beneficiario', 500).beneficiario.anchoMm).toBe(150);
  });
});

describe('ponerMedida', () => {
  it('redondea a un decimal y no topa (el servidor rechaza lo que se sale)', () => {
    const formato = ponerMedida(formatoDeEjemplo(), 'beneficiario', { medida: 'xMm', valor: 200.26 });
    expect(formato.beneficiario.xMm).toBe(200.3);
  });

  it('ignora lo que no es número', () => {
    const formato = formatoDeEjemplo();
    expect(ponerMedida(formato, 'beneficiario', { medida: 'xMm', valor: Number.NaN })).toBe(formato);
  });

  it('pone el tamaño de letra del campo', () => {
    expect(
      ponerMedida(formatoDeEjemplo(), 'beneficiario', { medida: 'tamanoPt', valor: 12 }).beneficiario.tamanoPt,
    ).toBe(12);
  });
});

describe('anuncioDeMovimiento', () => {
  it('dice la posición en mm desde la izquierda y desde arriba', () => {
    const formato = moverCampo(formatoDeEjemplo(), 'beneficiario', { dxMm: 0.5, dyMm: 0 });
    expect(anuncioDeMovimiento('Beneficiario', formato, 'beneficiario')).toBe(
      'Beneficiario: 25.5 mm desde la izquierda, 24 mm desde arriba',
    );
  });
});
