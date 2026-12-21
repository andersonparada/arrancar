/** Lo que se manda al servidor para registrar o cambiar trabajadores, relaciones y condiciones. */
import type {
  CausaDeFin,
  Condicion,
  Cuenta,
  DatosDeRelacion,
  FormaDePago,
  Sexo,
  TipoDeContrato,
} from './trabajadores.tipos';

/** Terminar una relación: el último día, la causa y la casilla de que nadie tiene inamovilidad (CT arts. 151 c y 153…). */
export interface DatosDeTerminacion {
  fechaDeFin: string;
  causaDeFin: CausaDeFin;
  confirmoSinInamovilidad: boolean;
  confirmoRenunciaEscritaYVoluntaria: boolean;
  /** Solo en renuncia o mutuo acuerdo: la ratificación ante la Inspección General de Trabajo (opcional; la empresa puede exigirla). */
  ratificacion?: { fecha: string; acta: string };
}

/** Terminar de una vez a varias personas (hasta 500): lo común y, si hace falta, otra causa para algunas. La causa del lote es fin de plazo u obra o despido injustificado. */
export interface DatosDeTerminacionEnLote {
  trabajadorIds: string[];
  fechaDeFin: string;
  causaDeFin: CausaDeFin;
  causasPorTrabajador?: Record<string, CausaDeFin>;
  /** Las personas con renuncia o mutuo acuerdo cuyo escrito firmado se confirmó. */
  constanciasPorEscrito?: string[];
  confirmoSinInamovilidad: boolean;
}

/** Quiénes se terminaron, a quiénes no hubo que tocar y los avisos por persona (p. ej. posible inamovilidad). */
export interface ResultadoDeTerminacionEnLote {
  terminadas: string[];
  yaTerminadas: string[];
  avisos: { trabajadorId: string; codigo: string }[];
}

/** Un concepto de la condición como se manda al servidor. */
export interface ConceptoAEnviar {
  conceptoId: string;
  valor: string | null;
  cantidad: string | null;
  consentimientoEn: string | null;
}

/** Lo que se ajusta en una condición respecto del puesto. */
export type AjustesDeCondicion = Partial<
  Pick<
    Condicion,
    | 'actividad'
    | 'jornada'
    | 'horasSemanales'
    | 'tipoDePago'
    | 'claseDeTrabajo'
    | 'salarioBase'
    | 'unidadDelSalario'
    | 'destinoDelCosto'
  >
>;

/** La condición que se escribe: lo que no se ajusta se copia del puesto en el servidor. */
export interface DatosDeCondicion {
  puestoId: string;
  grupoDePagoId: string;
  localidadId: string;
  departamentoId?: string | null;
  ajustes?: AjustesDeCondicion;
  conceptos?: ConceptoAEnviar[];
}

/** Los datos personales que se escriben (la localidad y el grupo son los de la condición). */
export interface DatosDeTrabajador {
  terceroId: string;
  codigo: string;
  sexo: Sexo;
  fechaDeNacimiento: string | null;
  nacionalidad: 'GT';
  estadoCivil: string | null;
  hijos: number | null;
  esMadre: boolean;
  vecindadDepartamentoCodigo: string;
  vecindadMunicipioCodigo: string;
  formaDePago: FormaDePago;
  /** Ausente la deja como está; `null` la quita. Solo con `trabajadores.cuenta-bancaria`. */
  cuenta?: Cuenta | null;
}

export interface AfiliacionAlAlta {
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
  motivoSinIgss: string | null;
}

export interface DatosDeAlta {
  trabajador: DatosDeTrabajador & AfiliacionAlAlta;
  relacion: DatosDeRelacion;
  condicion: DatosDeCondicion;
  declaraMayoriaDeEdad?: boolean;
}

export interface PersonaDeAltaRapida {
  nombres: string;
  apellidos: string;
  dpi: string | null;
  nit: string | null;
  sexo: Sexo;
  vecindadDepartamentoCodigo: string;
  vecindadMunicipioCodigo: string;
  fechaDeNacimiento: string | null;
  declaraMayoriaDeEdad: boolean;
  esMadre: boolean;
}

export interface DatosDeAltaRapida {
  localidadId: string;
  puestoId: string;
  grupoDePagoId: string;
  fechaDeInicio: string;
  tipoDeContrato?: TipoDeContrato;
  fechaDeFinEstimada: string | null;
  descripcionDelHecho: string | null;
  personas: PersonaDeAltaRapida[];
  claveDeIdempotencia: string;
}

export interface TrabajadorDeAltaRapida {
  trabajadorId: string;
  terceroId: string;
  nombre: string;
  codigo: string;
  posibleDuplicado: boolean;
  datosIncompletos: boolean;
}

export interface DatosParaCompletar {
  sexo?: Sexo;
  fechaDeNacimiento?: string;
  estadoCivil?: string | null;
  hijos?: number | null;
  vecindadDepartamentoCodigo?: string;
  vecindadMunicipioCodigo?: string;
  numeroDeAfiliacion?: string | null;
}

export interface DatosDeAfiliacion extends AfiliacionAlAlta {
  motivo: string;
}
