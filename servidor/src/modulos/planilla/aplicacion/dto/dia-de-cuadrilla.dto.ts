import type { DiaEscrito, ModoDeCantidad } from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { FormaDePagoDeLabor } from '../../dominio/datos-de-labor.js';

export interface SolicitudDeDia extends DiaEscrito {
  claveDeIdempotencia: string;
}

export interface AvisoDelDia {
  codigo: string;
  mensaje: string;
}

/** Nunca lleva precios, jornales ni totales de dinero: tampoco el resultado que se guarda con la clave. */
export interface RespuestaDeDia {
  diaId: string;
  version: number;
  avisos: AvisoDelDia[];
  /** Las labores que nacieron en Cultivos (PL-DIA-8a); vacío sin él. */
  labores: { numero: string; lugar: string }[];
}

export interface ConsultaDeLaPantalla {
  cuadrillaId: string;
  localidadId: string;
  fecha: string;
}

export interface PersonaDeLaPantalla {
  trabajadorId: string;
  nombre: string;
  codigo: string;
  /** Viene marcada como presente; a los prestados a otra cuadrilla no se les marca. */
  presente: boolean;
  prestado: boolean;
  conSueldo: boolean;
  /** Parte del día (0 a 1) que ya tiene anotada en otro lado, sin decir dónde. */
  yaAnotado: number;
}

export interface TarjetaDeLaPantalla {
  formaDeLaborId: string;
  orden: number;
  dondeTexto: string | null;
  modoDeCantidad: ModoDeCantidad | null;
  cadaUnoEnLoSuyo: boolean;
  /** Quiénes estaban en ella, sin cantidades ni horas. */
  personas: string[];
}

export interface FormaDeLaPantalla {
  formaDeLaborId: string;
  labor: string;
  variante: string | null;
  forma: FormaDePagoDeLabor;
  unidad: string | null;
  seSumaAlDia: boolean;
  cantidadPropuesta: ModoDeCantidad;
  /** `false`: falta el precio en esta finca; no se dice cuál es. */
  tienePrecio: boolean;
}

export interface PantallaDelDiaDto {
  cuadrilla: { id: string; nombre: string };
  localidadId: string;
  fecha: string;
  /** El día que ya existe, si quien pregunta lo ve. */
  diaId: string | null;
  /** La cuadrilla ya tiene ese día una jornada sin nombres: no se puede anotar. */
  hayJornada: boolean;
  personas: PersonaDeLaPantalla[];
  /** Quienes venían antes y ya no están contratados. */
  omitidas: string[];
  tarjetas: TarjetaDeLaPantalla[];
  formas: FormaDeLaPantalla[];
  /** Los últimos siete días, con el día anotado si lo hay. */
  semana: { fecha: string; diaId: string | null }[];
}
