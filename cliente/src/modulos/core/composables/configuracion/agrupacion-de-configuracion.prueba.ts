import { describe, expect, it } from 'vitest';
import type { VariableConfiguracion } from '../../servicios/configuracion.api';
import {
  agruparPorModulo,
  filtrarVariables,
  moduloDe,
  moduloDelEnlace,
  nombresDeModulos,
  moduloValido,
  tituloDeGrupo,
} from './agrupacion-de-configuracion';

const variable = (clave: string, descripcion = 'Una variable'): VariableConfiguracion => ({
  clave,
  descripcion,
  niveles: ['cuenta'],
  auditada: false,
  predeterminado: 1,
  control: { tipo: 'numero' },
  valores: {},
  efectivo: 1,
  origen: 'predeterminado',
});
const nombres = { bancos: 'Bancos', cultivos: 'Cultivos', 'caja-chica': 'Caja chica' };

describe('agrupación de la configuración', () => {
  const todas = [
    variable('cultivos.ciclos.dias'),
    variable('bancos.cheques.imprimir', 'Imprimir cheques'),
    variable('bancos.aprobaciones.niveles'),
    variable('core.regional.zona_horaria', 'Zona horaria'),
    variable('core.correo.puerto'),
    variable('inventarios.costeo.metodo'),
  ];

  it('los módulos van por nombre, con General primero, y solo los que tienen variables', () => {
    const modulos = agruparPorModulo(todas, nombres);
    expect(modulos.map((m) => m.nombre)).toEqual(['General', 'Bancos', 'Cultivos', 'Inventarios']);
    expect(modulos[0]?.total).toBe(2);
  });

  it('dentro del módulo agrupa por grupo con su subtítulo', () => {
    const bancos = agruparPorModulo(todas, nombres).find((m) => m.clave === 'bancos');
    expect(bancos?.grupos.map((g) => g.titulo)).toEqual(['Aprobaciones', 'Cheques']);
  });

  it('el subtítulo sin texto propio sale de la clave formateada', () => {
    expect(tituloDeGrupo('gastos_raros')).toBe('Gastos raros');
    expect(tituloDeGrupo('regional')).toBe('Formato regional');
    expect(moduloDe('core.interfaz.nombre')).toBe('general');
  });

  it('busca por descripción o clave sin importar tildes, mayúsculas ni orden', () => {
    expect(filtrarVariables(todas, 'CHEQUES').map((v) => v.clave)).toEqual(['bancos.cheques.imprimir']);
    expect(filtrarVariables(todas, 'zona').length).toBe(1);
    expect(filtrarVariables(todas, 'cheques bancos').length).toBe(1);
    expect(filtrarVariables(todas, '  ')).toBe(todas);
    expect(filtrarVariables(todas, 'nada')).toEqual([]);
  });

  it('el nombre de cada módulo es el de su grupo del menú', () => {
    const menu = (clave: string, titulo: string) => ({ clave, titulo });
    expect(
      nombresDeModulos([
        { clave: 'bancos', menu: [menu('otro', 'Otro'), menu('bancos', 'Bancos')] },
        { clave: 'core', menu: [menu('admin', 'Administración')] },
        { clave: 'vacio', menu: [] },
      ]),
    ).toEqual({ bancos: 'Bancos', core: 'Administración' });
  });

  it('toma de `?modulo=` solo un texto que sea un módulo con variables', () => {
    const modulos = agruparPorModulo(todas, nombres);
    expect(moduloDelEnlace(modulos, 'bancos')).toBe('bancos');
    expect(moduloDelEnlace(modulos, ['bancos', 'cultivos'])).toBeNull();
    expect(moduloDelEnlace(modulos, undefined)).toBeNull();
  });

  it('un módulo elegido que no existe se ignora', () => {
    const modulos = agruparPorModulo(todas, nombres);
    expect(moduloValido(modulos, 'bancos')).toBe('bancos');
    expect(moduloValido(modulos, 'inexistente')).toBeNull();
    expect(moduloValido(modulos, null)).toBeNull();
  });
});
