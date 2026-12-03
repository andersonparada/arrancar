import { beforeAll, describe, expect, it } from 'vitest';
import { definicionesModulos } from '../../../indice.js';
import { establecerRegistroModulos } from '../../modulos-sistema/registro-global.js';
import { RegistroModulos } from '../../modulos-sistema/registro-modulos.js';
import { CatalogoDeModulosEnRegistro } from './catalogo-de-modulos-en-registro.js';

describe('estados de los módulos para Plataforma', () => {
  beforeAll(() => establecerRegistroModulos(new RegistroModulos(definicionesModulos)));

  const estados = () => new CatalogoDeModulosEnRegistro().estados(new Set(['contabilidad']));

  it('Contabilidad trae su aviso de desactivación con el artículo del Código Tributario', () => {
    const contabilidad = estados().find((estado) => estado.clave === 'contabilidad');

    expect(contabilidad?.avisoAlDesactivar).toContain('art. 94 num. 4');
    expect(contabilidad?.avisoAlDesactivar).toContain('Al reactivarla se contabiliza lo pendiente');
  });

  it('los módulos sin aviso lo llevan en null', () => {
    expect(estados().find((estado) => estado.clave === 'terceros')?.avisoAlDesactivar).toBeNull();
  });
});
