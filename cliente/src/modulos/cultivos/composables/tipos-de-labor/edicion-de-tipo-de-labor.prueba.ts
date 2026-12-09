import { describe, expect, it } from 'vitest';
import type { DatosTipoDeLabor, TipoDeLabor } from '../../servicios/tipos-de-labor.api';
import { datosDeTipoDeLabor, edicionDe } from './edicion-de-tipo-de-labor';

const datos: DatosTipoDeLabor = {
  nombre: 'Registro de prueba',
  rubroId: '00000000-0000-4000-8000-000000000001',
  aplicaInsumos: false,
  esCosecha: false,
  esTransformacion: false,
  activo: true,
};
const tipoDeLabor: TipoDeLabor = { id: 'registro-1', ...datos, rubroNombre: null };

describe('ventana de tipos de labor', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeTipoDeLabor(edicionDe(tipoDeLabor))).toEqual(datos);
    expect(edicionDe(tipoDeLabor).id).toBe(tipoDeLabor.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });
});
