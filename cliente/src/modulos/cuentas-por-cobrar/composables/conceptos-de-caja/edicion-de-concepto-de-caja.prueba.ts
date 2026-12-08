import { describe, expect, it } from 'vitest';
import type { DatosConceptoDeCaja, ConceptoDeCaja } from '../../servicios/conceptos-de-caja.api';
import { datosDeConceptoDeCaja, edicionDe } from './edicion-de-concepto-de-caja';

const datos: DatosConceptoDeCaja = {
  nombre: 'Registro de prueba',
  tipo: 'ingreso',
  activo: true,
};
const conceptoDeCaja: ConceptoDeCaja = { id: 'registro-1', ...datos };

describe('ventana de conceptos de caja', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeConceptoDeCaja(edicionDe(conceptoDeCaja))).toEqual(datos);
    expect(edicionDe(conceptoDeCaja).id).toBe(conceptoDeCaja.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });
});
