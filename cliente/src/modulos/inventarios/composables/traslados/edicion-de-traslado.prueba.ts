import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { renglonNuevo } from '../documentos/edicion-de-renglones';
import {
  datosDeRecepcion,
  datosDeTraslado,
  destinoVigente,
  erroresDeRecepcion,
  erroresDeTraslado,
  opcionesDeDestino,
  recepcionNueva,
  resumenDeRecepcion,
  resumenDeTraslado,
  trasladoNuevo,
} from './edicion-de-traslado';

beforeEach(() => setActivePinia(createPinia()));

const completo = () => ({
  ...trasladoNuevo('2026-11-24'),
  bodegaId: 'origen',
  bodegaDeDestinoId: 'destino',
  renglones: [renglonNuevo('a', '2'), renglonNuevo('b', '1')],
});

describe('traslado: lo que se manda', () => {
  it('manda origen, destino y renglones sin costo', () => {
    const datos = datosDeTraslado({ ...completo(), entregadoA: ' Juan ', observaciones: '  ' });
    expect(datos).toMatchObject({
      fecha: '2026-11-24',
      bodegaDeOrigenId: 'origen',
      bodegaDeDestinoId: 'destino',
      entregadoA: 'Juan',
      observaciones: null,
    });
    expect(datos.renglones).toHaveLength(2);
    expect(datos.renglones.every((renglon) => renglon.costoTotal === null)).toBe(true);
  });

  it('lo no elegido viaja vacío para que el servidor diga qué falta', () => {
    const datos = datosDeTraslado(trasladoNuevo());
    expect(datos.bodegaDeOrigenId).toBe('');
    expect(datos.bodegaDeDestinoId).toBe('');
  });

  it('la recepción manda la fecha y la nota solo si se escribieron', () => {
    expect(datosDeRecepcion({ ...recepcionNueva('2026-11-24'), observaciones: '' })).toEqual({
      fecha: '2026-11-24',
      observaciones: null,
    });
    expect(datosDeRecepcion({ ...recepcionNueva(''), observaciones: 'Llegó completo' })).toEqual({
      fecha: null,
      observaciones: 'Llegó completo',
    });
  });
});

describe('traslado: errores del encabezado', () => {
  it('pide fecha, origen y destino con el mensaje que dice qué hacer', () => {
    const errores = erroresDeTraslado({ ...trasladoNuevo(''), bodegaDeDestinoId: null });
    expect(Object.keys(errores).sort()).toEqual(['bodegaDeDestinoId', 'bodegaId', 'fecha']);
    expect(errores.bodegaDeDestinoId).toContain('Elija');
  });

  it('el destino no puede ser el origen', () => {
    const errores = erroresDeTraslado({ ...completo(), bodegaDeDestinoId: 'origen' });
    expect(errores.bodegaDeDestinoId).toContain('otra bodega');
  });

  it('un traslado completo no tiene errores', () => {
    expect(erroresDeTraslado(completo())).toEqual({});
  });
});

describe('traslado: destinos', () => {
  const destinos = [
    { id: 'c', nombre: 'Zona norte' },
    { id: 'a', nombre: 'Agroquímicos' },
    { id: 'o', nombre: 'Principal' },
  ];

  it('ofrece los destinos por nombre y sin la bodega de origen', () => {
    const opciones = opcionesDeDestino(destinos, 'o');
    expect(opciones.map((opcion) => opcion.texto)).toEqual([
      'Elija la bodega de destino',
      'Agroquímicos',
      'Zona norte',
    ]);
  });

  it('al cambiar el origen se quita un destino que sería el mismo', () => {
    expect(destinoVigente('o', 'o')).toBeNull();
    expect(destinoVigente('a', 'o')).toBe('a');
    expect(destinoVigente(null, 'o')).toBeNull();
  });
});

describe('recepción: fecha obligatoria', () => {
  it('sin fecha dice qué escribir', () => {
    expect(erroresDeRecepcion(recepcionNueva(''))).toHaveProperty('fecha');
    expect(erroresDeRecepcion(recepcionNueva('2026-11-24'))).toEqual({});
  });
});

describe('traslado: textos de confirmación', () => {
  it('el resumen dice de dónde a dónde, que el costo no cambia y que se puede anular', () => {
    const texto = resumenDeTraslado(completo(), 'Principal', 'Zona norte');
    expect(texto).toContain('2 artículos');
    expect(texto).toContain('«Principal»');
    expect(texto).toContain('«Zona norte»');
    expect(texto).toContain('en tránsito');
    expect(texto).toContain('no cambian');
    expect(texto).toContain('anularlo');
  });

  it('la recepción dice que entra completa y adónde mandar lo que faltó', () => {
    const texto = resumenDeRecepcion({ numero: 7, destino: 'Zona norte' }, '2026-11-24');
    expect(texto).toContain('n.º 7');
    expect(texto).toContain('completo');
    expect(texto).toContain('ajuste');
  });
});
