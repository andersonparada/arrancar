import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { cantidadParcial, cantidadEscrita, errorDeCantidad, textoDeCantidad } from '../activos/cantidad-parcial';
import { datosDeBaja, edicionDeBajaNueva, erroresDeBaja, mensajeDeBaja } from '../bajas/edicion-de-baja';
import {
  datosDeTraslado,
  edicionDeTrasladoNueva,
  erroresDeTraslado,
  mensajeDeTraslado,
} from '../traslados/edicion-de-traslado';
import {
  codigosEscritos,
  datosDeDivision,
  datosDeSeparacion,
  edicionDeDivisionNueva,
  edicionDeSeparacionNueva,
  erroresDeDivision,
  erroresDeSeparacion,
  mensajeDeDivision,
  fichaTrasAnular,
  mensajeDeSeparacion,
  presentacionDeDivision,
} from './edicion-de-division';

import type { Division } from '../../servicios/divisiones.api';

beforeEach(() => setActivePinia(createPinia()));

describe('cantidad parcial', () => {
  it('lee solo enteros positivos', () => {
    expect(cantidadEscrita(' 3 ')).toBe(3);
    expect(cantidadEscrita(4)).toBe(4);
    for (const malo of ['', '0', '-1', '2.5', 'abc']) expect(cantidadEscrita(malo)).toBeNull();
  });

  it('un activo de una pieza no pide cantidad', () => {
    expect(errorDeCantidad('', 1)).toBeUndefined();
    expect(cantidadParcial('1', 1)).toBeUndefined();
  });

  it('dice cómo corregir y pasa de largo lo válido', () => {
    expect(errorDeCantidad('', 10)).toContain('1 a 10');
    expect(errorDeCantidad('11', 10)).toContain('10 o menos');
    expect(errorDeCantidad('10', 10)).toBeUndefined();
  });

  it('solo es parcial si es menos que el total', () => {
    expect(cantidadParcial('3', 10)).toBe(3);
    expect(cantidadParcial('10', 10)).toBeUndefined();
    expect(textoDeCantidad('3', 10)).toBe('3 de las 10 piezas');
    expect(textoDeCantidad(10, 10)).toBe('las 10 piezas');
  });
});

describe('dividir y separar', () => {
  it('pide una cantidad menor que la del activo, fecha y motivo', () => {
    const edicion = { ...edicionDeDivisionNueva('2027-03-01', 10), cantidad: '10', fecha: '' };
    expect(Object.keys(erroresDeDivision(edicion)).sort()).toEqual(['cantidad', 'fecha', 'motivo']);
    expect(erroresDeDivision({ ...edicion, cantidad: '3', fecha: '2027-03-01', motivo: 'x' })).toEqual({});
  });

  it('manda lo vacío como nulo y recorta', () => {
    const edicion = { ...edicionDeDivisionNueva('2027-03-01', 10), cantidad: 3, motivo: ' Envío ', codigo: ' ' };
    expect(datosDeDivision(edicion)).toEqual({ cantidad: 3, fecha: '2027-03-01', motivo: 'Envío', codigo: null });
  });

  it('el mensaje dice cuántas quedan y que se reparte en proporción', () => {
    const edicion = { ...edicionDeDivisionNueva('2027-03-01', 10), cantidad: '3' };
    const texto = mensajeDeDivision('A-1 · Laptop', edicion);
    expect(texto).toContain('3 de las 10');
    expect(texto).toContain('se queda con 7');
    expect(texto).toContain('siguiente código');
  });

  it('separa con códigos por renglón y no admite más que los activos nuevos', () => {
    expect(codigosEscritos(' A-2 \n\nA-3\n')).toEqual(['A-2', 'A-3']);
    const edicion = { ...edicionDeSeparacionNueva('2027-03-01', 3), motivo: 'x', codigos: 'a\nb\nc' };
    expect(erroresDeSeparacion(edicion).codigos).toContain('2 códigos');
    expect(erroresDeSeparacion({ ...edicion, codigos: 'a\nb' })).toEqual({});
    expect(datosDeSeparacion({ ...edicion, codigos: 'a\nb' }).codigos).toEqual(['a', 'b']);
    expect(mensajeDeSeparacion('A-1', edicion)).toContain('se crean 2 activos nuevos');
  });
});

describe('cantidad en traslados y bajas', () => {
  const activo = { id: 'a1', codigo: 'A-1', descripcion: 'Laptop', cantidad: 10 };

  it('el traslado de todo no manda cantidad; de una parte, sí, y la explica', () => {
    const edicion = { ...edicionDeTrasladoNueva('2027-03-01', [activo]), recibidoPor: 'Ana', motivo: 'm' };
    expect(datosDeTraslado([activo], edicion).renglones[0]?.cantidad).toBeUndefined();
    const parcial = { ...edicion, cantidad: '4' };
    expect(datosDeTraslado([activo], parcial).renglones).toEqual([{ activoId: 'a1', cantidad: 4 }]);
    const texto = mensajeDeTraslado([activo], parcial, { localidad: null, departamento: null });
    expect(texto).toContain('4 de las 10 piezas');
    expect(texto).toContain('las otras 6 se quedan');
    expect(erroresDeTraslado({ ...parcial, cantidad: '' }).cantidad).toBeDefined();
  });

  it('con varios activos no se pide cantidad', () => {
    const edicion = {
      ...edicionDeTrasladoNueva('2027-03-01', [activo, { ...activo, id: 'a2' }]),
      recibidoPor: 'A',
      motivo: 'm',
    };
    expect(erroresDeTraslado(edicion)).toEqual({});
  });

  it('la baja parcial manda la cantidad y avisa que se divide', () => {
    const edicion = { ...edicionDeBajaNueva('2027-03-01', 10), causa: 'destruccion' as const, cantidad: 2 };
    expect(datosDeBaja('a1', edicion).cantidad).toBe(2);
    expect(mensajeDeBaja('A-1 · Laptop', edicion, false)).toContain('2 de las 10 piezas de A-1');
    expect(mensajeDeBaja('A-1 · Laptop', edicion, false)).toContain('las otras 8 siguen en uso');
    expect(datosDeBaja('a1', { ...edicion, cantidad: 10 }).cantidad).toBeUndefined();
    expect(erroresDeBaja({ ...edicion, cantidad: '99' }).cantidad).toContain('10 o menos');
  });
});

describe('presentación de una división en la ficha', () => {
  const division = {
    activoOrigenId: 'o',
    activoNuevoId: 'n',
    codigoDelActivoNuevo: 'A-0002',
    estado: 'vigente',
  } as Division;

  it('en el original ofrece anular y enlaza al activo nuevo, aunque esté vigente', () => {
    const p = presentacionDeDivision(division, 'o');
    expect(p).toMatchObject({ esOrigen: true, activoDelEnlace: 'n', puedeOfrecerAnular: true });
    expect(p.titulo).toBe('Activo nuevo A-0002');
  });

  it('en el nuevo enlaza al original y también ofrece anular', () => {
    const p = presentacionDeDivision(division, 'n');
    expect(p).toMatchObject({ esOrigen: false, activoDelEnlace: 'o', puedeOfrecerAnular: true });
    expect(p.textoDelEnlace).toBe('Ver el activo original');
  });

  it('anulada no ofrece anular ni enlaza al nuevo borrado', () => {
    const anulada = { ...division, estado: 'anulada', activoNuevoId: null } as Division;
    expect(presentacionDeDivision(anulada, 'o')).toMatchObject({ activoDelEnlace: null, puedeOfrecerAnular: false });
  });

  it('tras anular desde el nuevo va al original; desde el original recarga', () => {
    expect(fichaTrasAnular(division, 'n')).toBe('o');
    expect(fichaTrasAnular(division, 'o')).toBeNull();
  });
});
