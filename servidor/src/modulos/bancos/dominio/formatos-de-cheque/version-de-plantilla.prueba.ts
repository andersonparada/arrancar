import { describe, expect, it } from 'vitest';
import { huellaDelFormato } from './huella-del-formato.js';
import { plantillaDeFabrica } from './semilla-de-plantillas.js';
import {
  primeraVersion,
  TextoDePlantillaInvalido,
  versionConEstado,
  versionPublicada,
  type VersionDePlantilla,
} from './version-de-plantilla.js';

const { nombre, descripcion, formato } = plantillaDeFabrica('cheque_suelto');
const datos = { nombre, descripcion, formato };

function guardada(cambios: Partial<VersionDePlantilla> = {}): VersionDePlantilla {
  const base = primeraVersion('mi_base', datos);
  return { ...base, creadaEn: new Date(), creadaPor: null, ...cambios };
}

describe('primeraVersion', () => {
  it('es la versión 1, publicar, activa, sin motivo y con la huella del formato', () => {
    const version = primeraVersion('mi_base', { ...datos, nombre: '  Mi base  ' });

    expect(version).toMatchObject({ clave: 'mi_base', numero: 1, accion: 'publicar', activa: true, motivo: null });
    expect(version.nombre).toBe('Mi base');
    expect(version.huella).toBe(huellaDelFormato(formato));
  });

  it('rechaza un nombre o una descripción vacíos o demasiado largos', () => {
    expect(() => primeraVersion('mi_base', { ...datos, nombre: '   ' })).toThrow(TextoDePlantillaInvalido);
    expect(() => primeraVersion('mi_base', { ...datos, nombre: 'x'.repeat(81) })).toThrow(TextoDePlantillaInvalido);
    expect(() => primeraVersion('mi_base', { ...datos, descripcion: 'x'.repeat(301) })).toThrow(
      TextoDePlantillaInvalido,
    );
  });
});

describe('versionPublicada', () => {
  it('suma un número, trae el motivo y calcula la huella del formato nuevo', () => {
    const movido = { ...formato, desplazamiento: { xMm: 1, yMm: 1 } };

    const version = versionPublicada(guardada(), { ...datos, formato: movido, motivo: ' Se corrió ' });

    expect(version).toMatchObject({ numero: 2, accion: 'publicar', activa: true, motivo: 'Se corrió' });
    expect(version.huella).toBe(huellaDelFormato(movido));
    expect(version.huella).not.toBe(guardada().huella);
  });

  it('sin motivo no hay versión nueva', () => {
    expect(() => versionPublicada(guardada(), { ...datos, motivo: '  ' })).toThrow(TextoDePlantillaInvalido);
    expect(() => versionPublicada(guardada(), { ...datos, motivo: 'x'.repeat(301) })).toThrow(TextoDePlantillaInvalido);
  });

  it('publicar sobre una inactiva deja la versión nueva activa', () => {
    const inactiva = guardada({ numero: 4, activa: false, accion: 'inactivar' });

    expect(versionPublicada(inactiva, { ...datos, motivo: 'Corrige' })).toMatchObject({ numero: 5, activa: true });
  });
});

describe('versionConEstado', () => {
  it('inactivar y reactivar copian el formato, los textos y la huella de la anterior', () => {
    const anterior = guardada({ numero: 3 });

    const inactiva = versionConEstado(anterior, { activa: false, motivo: 'Se retira' });
    const reactivada = versionConEstado(
      { ...anterior, ...inactiva, creadaEn: new Date(), creadaPor: null },
      {
        activa: true,
        motivo: 'Vuelve',
      },
    );

    expect(inactiva).toMatchObject({ numero: 4, accion: 'inactivar', activa: false, motivo: 'Se retira' });
    expect(inactiva.formato).toBe(anterior.formato);
    expect(inactiva.huella).toBe(anterior.huella);
    expect(reactivada).toMatchObject({ numero: 5, accion: 'reactivar', activa: true });
  });

  it('exige el motivo', () => {
    expect(() => versionConEstado(guardada(), { activa: false, motivo: '' })).toThrow(TextoDePlantillaInvalido);
  });
});
