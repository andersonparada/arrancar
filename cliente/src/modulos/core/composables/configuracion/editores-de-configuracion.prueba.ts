import { describe, expect, it } from 'vitest';
import type { DefinicionModuloCliente } from '../../tipos';
import { editorDeConfiguracion, formatoDeConfiguracion } from './editores-de-configuracion';

const cargador = () => Promise.resolve({ default: {} });
const modulo = (clave: string, editores?: DefinicionModuloCliente['editoresDeConfiguracion']) => ({
  clave,
  rutas: [],
  menu: [],
  editoresDeConfiguracion: editores,
});

describe('editores propios de configuración', () => {
  it('encuentra el editor que un módulo aporta para una clave', () => {
    const modulos = [modulo('terceros'), modulo('cultivos', { 'cultivos.x.cuenta': cargador })];
    expect(editorDeConfiguracion(modulos, 'cultivos.x.cuenta')).toBe(cargador);
  });

  it('encuentra el formato que un módulo aporta para leer un valor', () => {
    const formato = () => 'leído';
    const modulos = [{ ...modulo('bancos'), formatosDeConfiguracion: { 'bancos.x.y': formato } }];
    expect(formatoDeConfiguracion(modulos, 'bancos.x.y')).toBe(formato);
    expect(formatoDeConfiguracion(modulos, 'otra')).toBeUndefined();
  });

  it('una variable sin editor propio usa el campo común', () => {
    expect(
      editorDeConfiguracion([modulo('cultivos', { 'cultivos.x.cuenta': cargador })], 'cultivos.y.otra'),
    ).toBeNull();
    expect(editorDeConfiguracion([], 'cualquiera')).toBeNull();
  });
});
