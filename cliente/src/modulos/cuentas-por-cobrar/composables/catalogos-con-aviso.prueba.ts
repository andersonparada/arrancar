import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { explicacionDeCatalogos } from './catalogos-con-aviso';

describe('catálogos de la caja que no se pudieron traer', () => {
  it('un 403 dice que falta el permiso, no que todavía no existe', () => {
    const texto = explicacionDeCatalogos(new ErrorApi(403, { codigo: 'acceso_denegado', mensaje: 'No.' }));
    expect(texto).toContain('No tiene permiso para ver');
    expect(texto).not.toContain('disponibles todavía');
  });

  it('otra falla pide revisar la conexión', () => {
    expect(explicacionDeCatalogos(new Error('x'))).toContain('Revise su conexión');
  });
});
