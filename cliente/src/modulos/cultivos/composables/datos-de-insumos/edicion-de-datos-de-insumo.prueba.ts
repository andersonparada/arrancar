import { describe, expect, it } from 'vitest';
import type { DatosDeInsumoRegistrados } from '../../servicios/datos-de-insumos.api';
import { datosDeInsumo, edicionDe, opcionesDeArticulos } from './edicion-de-datos-de-insumo';

const insumo: DatosDeInsumoRegistrados = {
  articuloId: 'a-1',
  articuloNombre: 'Cipermetrina',
  ingredienteActivo: 'Cipermetrina',
  registro: 'REG-1',
  diasDeCarencia: 7,
  diasDeReingreso: 1,
  categoriaToxicologica: 'ii',
  dosisPorHectarea: '0.5000',
};

describe('ventana de datos de insumos', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    const { articuloId, articuloNombre, ...datos } = insumo;
    expect(datosDeInsumo(edicionDe(insumo))).toEqual(datos);
    expect(edicionDe(insumo)).toMatchObject({ articuloId, articuloNombre });
  });

  it('un insumo nuevo empieza sin artículo y lo vacío se manda como null', () => {
    const nuevo = edicionDe();
    expect(nuevo).toMatchObject({ abierta: true, articuloId: null });
    expect(datosDeInsumo(nuevo)).toEqual({
      ingredienteActivo: null,
      registro: null,
      diasDeCarencia: null,
      diasDeReingreso: null,
      categoriaToxicologica: null,
      dosisPorHectarea: null,
    });
  });

  it('los días se mandan como números', () => {
    const edicion = { ...edicionDe(), diasDeCarencia: '14', diasDeReingreso: '0' };
    expect(datosDeInsumo(edicion)).toMatchObject({ diasDeCarencia: 14, diasDeReingreso: 0 });
  });

  it('ofrece solo artículos activos, ordenados por nombre', () => {
    const base = { codigo: 'x', tipoDeInventario: 'suministros', manejaLotes: false, unidadBaseNombre: null };
    const opciones = opcionesDeArticulos([
      { ...base, id: '1', nombre: 'Zeta', activo: true },
      { ...base, id: '2', nombre: 'Inactivo', activo: false },
      { ...base, id: '3', nombre: 'Alfa', activo: true },
    ]);
    expect(opciones.map((o) => o.valor)).toEqual([null, '3', '1']);
  });
});
