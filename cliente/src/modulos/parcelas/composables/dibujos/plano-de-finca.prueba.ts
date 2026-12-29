import { describe, expect, it } from 'vitest';
import type { ParcelaDelPlano, Posicion } from '../../servicios/dibujos.api';
import {
  acercar,
  figurasDelPlano,
  filtrar,
  lienzoDelPlano,
  localidadesDe,
  mover,
  opcionesDelPlano,
  SIN_FILTROS_DE_PLANO,
  textoSinParcelas,
} from './plano-de-finca';
import { desproyectar, proyectar } from './proyeccion';

const ORIGEN = proyectar('gtm', [-90.5, 14.6]);
const esquina = (x: number, y: number): Posicion => desproyectar('gtm', { x: ORIGEN.x + x, y: ORIGEN.y + y });
const parcela = (codigo: string, lado: number, cambios: Partial<ParcelaDelPlano> = {}): ParcelaDelPlano => {
  const anillo = [esquina(0, 0), esquina(lado, 0), esquina(lado, lado), esquina(0, lado), esquina(0, 0)];
  return {
    parcelaId: codigo,
    madreId: null,
    nivel: 1,
    codigo,
    nombre: codigo,
    tipoNombre: 'Potrero',
    usoVigente: null,
    caminada: true,
    areaCalculadaM2: '1',
    margenM2: null,
    geometria: { type: 'MultiPolygon', coordinates: [[anillo]] },
    ...cambios,
  };
};
const madre = parcela('M', 200);
const hija = parcela('H', 100, { madreId: 'M', nivel: 2, tipoNombre: 'Lote', usoVigente: 'pastoreo' });

describe('plano de la finca', () => {
  it('filtra por nivel, tipo y uso; las opciones salen de lo que hay, por nombre', () => {
    const todas = [madre, hija];
    expect(filtrar(todas, SIN_FILTROS_DE_PLANO)).toHaveLength(2);
    expect(filtrar(todas, { nivel: 2, tipo: 'Lote', uso: 'pastoreo' })).toEqual([hija]);
    expect(filtrar(todas, { ...SIN_FILTROS_DE_PLANO, uso: 'sin_uso' })).toEqual([madre]);
    expect(opcionesDelPlano(todas).tipos.map((o) => o.texto)).toEqual(['Lote', 'Potrero']);
  });

  it('dibuja la madre primero y en contorno', () => {
    const lienzo = lienzoDelPlano({ parcelas: [hija, madre], sinDibujo: [], avisos: [], revisionIncompleta: false })!;
    const figuras = figurasDelPlano([hija, madre], lienzo);

    expect(figuras.map((f) => [f.parcela.codigo, f.esMadre])).toEqual([
      ['M', true],
      ['H', false],
    ]);
    expect(Math.round(figuras[1]!.centro.x)).toBe(50);
  });

  it('acerca hacia un punto, con topes, y mueve', () => {
    const vista = { minX: 0, minY: 0, ancho: 100, alto: 100 };
    expect(acercar(vista, 0.5)).toEqual({ minX: 25, minY: 25, ancho: 50, alto: 50 });
    expect(acercar(vista, 0.001).ancho).toBe(5);
    expect(acercar(vista, 10).ancho).toBe(200);
    expect(mover(vista, 10, -5)).toMatchObject({ minX: 10, minY: -5 });
  });

  it('las localidades salen de las parcelas, sin repetir', () => {
    const de = (localidadId: string, localidadNombre: string) => ({ localidadId, localidadNombre });
    expect(localidadesDe([de('2', 'Zapote'), de('1', 'Ana'), de('2', 'Zapote')]).map((o) => o.texto)).toEqual([
      'Ana',
      'Zapote',
    ]);
  });
});

describe('plano sin parcelas', () => {
  it('a quien puede crearlas le pide registrarlas; a quien no, que se las asignen', () => {
    expect(textoSinParcelas(true).descripcion).toContain('Registre las parcelas');
    expect(textoSinParcelas(false).descripcion).toContain('Pida que le asignen');
    expect(textoSinParcelas(false).descripcion).not.toContain('Registre');
  });
});
