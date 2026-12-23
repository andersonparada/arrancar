import { describe, expect, it } from 'vitest';
import type { DatosTipoDeLabor, TipoDeLabor } from '../../servicios/tipos-de-labor.api';
import { datosDeTipoDeLabor, edicionDe, rubroPorActivar } from './edicion-de-tipo-de-labor';

const datos: DatosTipoDeLabor = {
  nombre: 'Registro de prueba',
  rubroId: '00000000-0000-4000-8000-000000000001',
  aplicaInsumos: false,
  esCosecha: false,
  esTransformacion: false,
  activo: true,
  unidadSugerida: 'caja',
};
const tipoDeLabor: TipoDeLabor = { id: 'registro-1', ...datos, rubroNombre: null };

describe('ventana de tipos de labor', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeTipoDeLabor(edicionDe(tipoDeLabor))).toEqual(datos);
    expect(edicionDe(tipoDeLabor).id).toBe(tipoDeLabor.id);
  });

  it('la unidad en blanco se manda como nula, para quitarla', () => {
    expect(datosDeTipoDeLabor({ ...edicionDe(tipoDeLabor), unidadSugerida: '  ' }).unidadSugerida).toBeNull();
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });
});

describe('rubro que se ofrece activar con la labor', () => {
  const rubros = [{ id: 'r1', nombre: 'Ensilado', orden: 1, activo: false }];
  const activa = { activo: true, rubroId: 'r1' };

  it('solo al activar la labor y con su rubro inactivo', () => {
    expect(rubroPorActivar(activa, false, rubros)?.nombre).toBe('Ensilado');
    expect(rubroPorActivar(activa, true, rubros)).toBeNull();
    expect(rubroPorActivar({ ...activa, activo: false }, false, rubros)).toBeNull();
    expect(rubroPorActivar(activa, false, [{ ...rubros[0]!, activo: true }])).toBeNull();
  });
});
