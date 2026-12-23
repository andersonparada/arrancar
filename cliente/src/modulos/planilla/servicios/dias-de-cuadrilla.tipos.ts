import type { PersonaDeAltaRapida } from './trabajadores.api';

export type SituacionDelDia = 'presente' | 'falto' | 'permiso';
export type CausaDelDiaIncompleto = 'acordado' | 'lluvia' | 'empresa';
export type ModoDeCantidad = 'por_persona' | 'total_del_grupo';
export type FormaDePago = 'dia' | 'hora' | 'destajo';

export interface CuadrillaParaElDia {
  id: string;
  nombre: string;
  localidadId: string;
  localidadNombre: string;
  departamentoCodigo: string | null;
  municipioCodigo: string | null;
}

/** De qué cuadrilla, finca y fecha se habla. */
export interface ConsultaDelDia {
  cuadrillaId: string;
  localidadId: string;
  fecha: string;
}

export interface PersonaDeLaPantalla {
  trabajadorId: string;
  nombre: string;
  codigo: string;
  presente: boolean;
  prestado: boolean;
  conSueldo: boolean;
  conAusencia: boolean;
  /** Parte del día (0 a 1) que ya tiene anotada en otro lado. */
  yaAnotado: number;
  horasDeJornada: number;
}

export interface TarjetaDeLaPantalla {
  formaDeLaborId: string;
  orden: number;
  dondeTexto: string | null;
  modoDeCantidad: ModoDeCantidad | null;
  cadaUnoEnLoSuyo: boolean;
  personas: string[];
}

export interface FormaDeLaPantalla {
  formaDeLaborId: string;
  labor: string;
  variante: string | null;
  forma: FormaDePago;
  unidad: string | null;
  seSumaAlDia: boolean;
  cantidadPropuesta: ModoDeCantidad;
  tienePrecio: boolean;
}

export interface BorradorDelDia {
  contenido: unknown;
  versionBase: number | null;
  guardadoEn: string;
}

export interface PantallaDelDia {
  cuadrilla: { id: string; nombre: string };
  localidadId: string;
  fecha: string;
  diaId: string | null;
  hayJornada: boolean;
  personas: PersonaDeLaPantalla[];
  omitidas: string[];
  tarjetas: TarjetaDeLaPantalla[];
  formas: FormaDeLaPantalla[];
  borrador: BorradorDelDia | null;
  semana: { fecha: string; diaId: string | null }[];
}

export interface PersonaDelEnvio {
  ref: string;
  trabajadorId?: string;
  personaNueva?: PersonaDeAltaRapida | { nombres: string; apellidos: string };
  primerDia?: string;
  motivoDelPrimerDia?: string | null;
  situacion: SituacionDelDia;
  medioDia: boolean;
  causaDelDiaIncompleto: CausaDelDiaIncompleto | null;
  horas: null;
  horasExtra: string | null;
}

export interface TarjetaDelEnvio {
  formaDeLaborId: string;
  orden: number;
  dondeTexto: string | null;
  modoDeCantidad: ModoDeCantidad | null;
  totalDelGrupo: string | null;
  cadaUnoEnLoSuyo: boolean;
  renglones: { persona: string; parte: null; horas: string | null; cantidad: string | null }[];
}

export interface ContenidoDelDia {
  nadieTrabajo: boolean;
  personas: PersonaDelEnvio[];
  tarjetas: TarjetaDelEnvio[];
}

export interface DiaPorGuardar extends ContenidoDelDia, ConsultaDelDia {
  claveDeIdempotencia: string;
}

export interface RespuestaDelDia {
  diaId: string;
  version: number;
  avisos: { codigo: string; mensaje: string }[];
}

export interface DatosParaAltasDelDia {
  vigenteDesde: string;
  faltaParaElPlazo: ('vigenteHasta' | 'descripcionDelHecho')[];
  tipoDePago: 'sueldo' | 'jornal' | 'destajo' | 'mixto';
  jornadasAnteriores: { jornadaId: string; fecha: string; personas: number }[];
  jornadasAnterioresFueraDeAlcance: number;
  altasConJornadasAnteriores: 'avisar' | 'bloquear';
  diaAtrasado: boolean;
}
