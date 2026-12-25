import type * as api from '../../servicios/dias-de-cuadrilla.tipos';

const persona = (trabajadorId: string, cambios: Partial<api.PersonaGuardada> = {}): api.PersonaGuardada => ({
  asistenciaId: `a-${trabajadorId}`,
  trabajadorId,
  nombre: trabajadorId,
  codigo: trabajadorId.toUpperCase(),
  situacion: 'presente',
  parte: '1.0000',
  medioDia: false,
  causaDelDiaIncompleto: null,
  horas: null,
  horasExtra: null,
  conSueldo: false,
  enPlanilla: null,
  ...cambios,
});

const renglon = (ref: string, cantidad: string) => ({
  persona: ref,
  parte: '1.0000',
  horas: null,
  cantidad,
  pendiente: false,
});

/** El día de prueba ya guardado: «beto» está en una planilla. */
export function diaGuardadoDePrueba(cambios: Partial<api.DiaGuardado> = {}): api.DiaGuardado {
  return {
    id: 'dia',
    cuadrillaId: 'cuadrilla',
    cuadrilla: 'La uno',
    localidadId: 'finca',
    fecha: '2027-01-12',
    version: 3,
    nadieTrabajo: false,
    personasQueNoVe: 0,
    personas: [
      persona('ana'),
      persona('beto', { enPlanilla: { desde: '2027-01-11', hasta: '2027-01-15', estado: 'calculada' } }),
    ],
    tarjetas: [
      {
        formaDeLaborId: 'corte',
        orden: 1,
        descripcion: 'Corte',
        dondeTexto: 'Lote 3',
        modoDeCantidad: 'por_persona',
        totalDelGrupo: null,
        renglones: [renglon('ana', '7.00'), renglon('beto', '9.00')],
      },
    ],
    ...cambios,
  };
}
