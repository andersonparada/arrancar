import type * as api from '../../servicios/dias-de-cuadrilla.tipos';

export const CORTE: api.FormaDeLaPantalla = {
  formaDeLaborId: 'corte',
  labor: 'Corte',
  variante: null,
  forma: 'destajo',
  unidad: 'caja',
  seSumaAlDia: false,
  cantidadPropuesta: 'por_persona',
  tienePrecio: true,
};
export const LIMPIA: api.FormaDeLaPantalla = {
  ...CORTE,
  formaDeLaborId: 'limpia',
  labor: 'Limpia',
  forma: 'dia',
  unidad: null,
};
export const RIEGO: api.FormaDeLaPantalla = {
  ...CORTE,
  formaDeLaborId: 'riego',
  labor: 'Riego',
  forma: 'hora',
  unidad: null,
};

const persona = (trabajadorId: string, cambios: Partial<api.PersonaDeLaPantalla> = {}): api.PersonaDeLaPantalla => ({
  trabajadorId,
  nombre: trabajadorId,
  codigo: trabajadorId.toUpperCase(),
  presente: true,
  prestado: false,
  conSueldo: false,
  conAusencia: false,
  yaAnotado: 0,
  horasDeJornada: 8,
  ...cambios,
});

export function pantallaDePrueba(): api.PantallaDelDia {
  return {
    cuadrilla: { id: 'cuadrilla', nombre: 'La uno' },
    localidadId: 'finca',
    fecha: '2027-01-12',
    diaId: null,
    hayJornada: false,
    personas: [
      persona('ana'),
      persona('beto'),
      persona('dora', { presente: false, prestado: true }),
      persona('eva', { yaAnotado: 1 }),
    ],
    omitidas: [],
    tarjetas: [
      {
        formaDeLaborId: 'corte',
        orden: 1,
        dondeTexto: 'Lote 3',
        modoDeCantidad: 'por_persona',
        cadaUnoEnLoSuyo: false,
        personas: ['ana', 'beto', 'eva'],
      },
    ],
    formas: [CORTE, LIMPIA, RIEGO],
    borrador: null,
    semana: [
      { fecha: '2027-01-09', diaId: 'sabado' },
      { fecha: '2027-01-12', diaId: null },
    ],
  };
}
