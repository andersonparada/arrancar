import type { ClaveDeListaDeLabores } from '../../dominio/labores-sugeridas.js';
import type { LaborRevisada } from '../../dominio/revision-de-labores-sugeridas.js';

export interface ListaDeLaboresDto {
  clave: ClaveDeListaDeLabores;
  nombre: string;
  labores: LaborRevisada[];
}

/** Lo que se marcó en la ventana: las labores por crear y las que ya existen a las que se les pone la unidad. */
export interface SolicitudDeLaboresSugeridas {
  lista: ClaveDeListaDeLabores;
  labores: string[];
  unidades: string[];
}

export interface LaboresAgregadasDto {
  creadas: string[];
  conUnidad: string[];
}
