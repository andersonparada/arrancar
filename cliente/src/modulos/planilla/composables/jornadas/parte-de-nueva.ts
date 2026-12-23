import type { DatosParaLasAltas } from '../../servicios/jornadas.api';
import type { PersonaEnEdicion } from '../trabajadores/edicion-de-alta-rapida';
import type { ParteEnEdicion } from './edicion-de-reparto';

/** Quien se va a dar de alta, con la misma propuesta de pago que reciben las demás personas. */
export function parteDeNueva(
  nueva: PersonaEnEdicion,
  datos: DatosParaLasAltas | null,
  mixto: 'tarea' | 'dia_y_tarea',
): ParteEnEdicion {
  return {
    clave: `nueva-${nueva.clave}`,
    trabajadorId: null,
    nombre: '',
    jornales: '1',
    unidades: '',
    sePagaPor: mixto,
    tipoDePago: datos?.tipoDePago ?? null,
    cobraLasUnidades: datos?.cobraLasUnidades ?? true,
    conAusencia: false,
    nueva,
  };
}
