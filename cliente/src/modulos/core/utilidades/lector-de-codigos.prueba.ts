import { describe, expect, it } from 'vitest';
import {
  disponibilidadDelLector,
  esLecturaRepetida,
  mensajeDeErrorDeCamara,
  normalizarCodigo,
  primerCodigoLeido,
} from './lector-de-codigos';

describe('disponibilidadDelLector', () => {
  const camara = { mediaDevices: { getUserMedia: () => null } };
  it('sin cámara o sin https no hay lector', () => {
    expect(disponibilidadDelLector({ navigator: {} })).toBe('sin_camara');
    expect(disponibilidadDelLector({})).toBe('sin_camara');
  });
  it('con cámara pero sin detector del navegador lo dice aparte', () => {
    expect(disponibilidadDelLector({ navigator: camara })).toBe('sin_detector');
  });
  it('con cámara y detector está listo', () => {
    const detector = class {
      detect = async () => [];
    };
    expect(disponibilidadDelLector({ navigator: camara, BarcodeDetector: detector })).toBe('listo');
  });
});

describe('normalizarCodigo', () => {
  it('quita espacios y el salto de línea con que cierran los lectores de mano', () => {
    expect(normalizarCodigo('  7501055\r\n')).toBe('7501055');
    expect(normalizarCodigo('AB\t12')).toBe('AB12');
  });
});

describe('esLecturaRepetida', () => {
  const ultima = { codigo: 'A1', instante: 1000 };
  it('la misma lectura dentro de la espera se ignora', () => {
    expect(esLecturaRepetida(ultima, { codigo: 'A1', instante: 2000 })).toBe(true);
  });
  it('pasada la espera, o con otro código, se acepta', () => {
    expect(esLecturaRepetida(ultima, { codigo: 'A1', instante: 4000 })).toBe(false);
    expect(esLecturaRepetida(ultima, { codigo: 'B2', instante: 1500 })).toBe(false);
    expect(esLecturaRepetida(null, { codigo: 'A1', instante: 1500 })).toBe(false);
  });
});

describe('primerCodigoLeido', () => {
  it('toma el primero con texto', () => {
    expect(primerCodigoLeido([{ rawValue: ' ' }, { rawValue: ' X9 ' }, { rawValue: 'Y' }])).toBe('X9');
  });
  it('sin códigos devuelve null', () => {
    expect(primerCodigoLeido([])).toBeNull();
  });
});

describe('mensajeDeErrorDeCamara', () => {
  const con = (nombre: string) => Object.assign(new Error('x'), { name: nombre });
  it('dice cómo corregir según el motivo', () => {
    expect(mensajeDeErrorDeCamara(con('NotAllowedError'))).toContain('permiso');
    expect(mensajeDeErrorDeCamara(con('NotFoundError'))).toContain('No se encontró');
    expect(mensajeDeErrorDeCamara(con('NotReadableError'))).toContain('otra aplicación');
    expect(mensajeDeErrorDeCamara('raro')).toContain('Vuelva a intentar');
  });
});
