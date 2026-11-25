import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { describe, expect, it } from 'vitest';
import {
  admiteDocumentos,
  avisoDeSubida,
  mensajeDeAnulacionDeBaja,
  mensajeDeErrorDeSubida,
  numeroDelActa,
  ofreceDenuncia,
  opcionesDeTipoDeActa,
  problemaDelArchivoDeBaja,
  tituloDelActa,
} from './edicion-del-acta';

const MB = 1024 * 1024;
const archivo = (type: string, size: number, name = 'a.pdf') => ({ type, size, name });

describe('acta de baja', () => {
  it('numera con el año y cuatro dígitos', () => {
    expect(numeroDelActa(2026, 7)).toBe('2026-0007');
    expect(tituloDelActa('venta')).toBe('Acta de venta');
    expect(tituloDelActa('robo')).toBe('Acta de baja');
  });

  it('revisa el archivo y dice cómo corregirlo', () => {
    expect(problemaDelArchivoDeBaja(archivo('application/pdf', MB))).toBeNull();
    expect(problemaDelArchivoDeBaja(archivo('image/jpeg', 12 * MB, 'f.jpg'))).toBeNull();
    expect(problemaDelArchivoDeBaja(archivo('image/heic', MB, 'f.heic'))).toMatch(/JPEG/);
    expect(problemaDelArchivoDeBaja(archivo('application/pdf', 11 * MB))).toMatch(/máximo es 10.0 MB/);
    expect(problemaDelArchivoDeBaja(archivo('application/pdf', 0))).toMatch(/vacío/);
  });

  it('ofrece la denuncia en robo y extravío o si ya hay una', () => {
    const base = { causa: 'destruccion' as const, numeroDeDenuncia: null, tieneDenuncia: false };
    expect(ofreceDenuncia(base)).toBe(false);
    expect(ofreceDenuncia({ ...base, causa: 'robo' })).toBe(true);
    expect(ofreceDenuncia({ ...base, numeroDeDenuncia: 'MP-1' })).toBe(true);
  });

  it('una baja anulada no admite documentos', () => {
    expect(admiteDocumentos({ estado: 'vigente' })).toBe(true);
    expect(admiteDocumentos({ estado: 'anulada' })).toBe(false);
  });

  it('los avisos y las opciones salen en español y en orden', () => {
    expect(avisoDeSubida('acta', true)).toBe('El acta firmada se reemplazó.');
    expect(avisoDeSubida('denuncia', false)).toBe('La denuncia se adjuntó.');
    expect(opcionesDeTipoDeActa().map((o) => o.valor)).toEqual(['administrativa', 'notarial']);
  });

  it('la anulación explica qué vuelve a pasar', () => {
    const texto = mensajeDeAnulacionDeBaja({
      numero: 3,
      anioDeNumero: 2026,
      acto: { causa: 'venta' } as never,
      activo: { codigo: 'AF-1' } as never,
    });
    expect(texto).toContain('acta de venta 2026-0003');
    expect(texto).toMatch(/mes de la baja sigue abierto/);
  });

  it('dice el motivo del rechazo aunque el servidor mande detalles en arreglo', () => {
    const rechazo = new ErrorApi(400, {
      codigo: 'pdf_con_contenido_activo',
      mensaje: 'El PDF trae formularios o JavaScript. Expórtelo de nuevo como PDF plano.',
      detalles: ['formularios'],
    });
    expect(mensajeDeErrorDeSubida(rechazo)).toMatch(/formularios o JavaScript/);
    expect(mensajeDeErrorDeSubida('algo raro')).toMatch(/No se pudo subir/);
  });
});
