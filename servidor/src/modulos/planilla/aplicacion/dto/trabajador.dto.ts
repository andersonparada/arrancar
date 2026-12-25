import type { AvisoDeCondicion } from '../../dominio/avisos-de-condicion.js';
import type { AvisoDeContrato } from '../../dominio/avisos-de-contrato.js';
import type { AvisoDeTrabajador } from '../../dominio/avisos-de-trabajador.js';
import type { NaturalezaDeLaLabor, TipoDePago } from '../../dominio/datos-de-puesto.js';
import type { DatosDeCondicion } from '../../dominio/datos-de-condicion.js';
import type { CausaDeFin, DatosDeRelacion } from '../../dominio/datos-de-relacion.js';
import type { DatosDeTrabajador, FormaDeTrabajador, Sexo, TipoDeCuenta } from '../../dominio/datos-de-trabajador.js';
import type { ConceptoDeSistemaDelPuesto } from '../../dominio/conceptos-de-sistema-del-puesto.js';

/** La cuenta de la persona; el número va enmascarado (últimos 4) salvo con `planilla.trabajadores.cuenta-bancaria`. */
export interface CuentaDto {
  banco: string;
  tipoDeCuenta: TipoDeCuenta;
  numeroDeCuenta: string;
}

/** Un trabajador tal como lo ve el usuario en listas y fichas. Nunca lleva el DPI ni la cuenta completa sin permiso. */
export interface TrabajadorDto {
  id: string;
  terceroId: string;
  /** El nombre de la persona en Terceros. */
  nombre: string;
  tieneDpi: boolean;
  codigo: string;
  sexo: Sexo;
  fechaDeNacimiento: string | null;
  /** Se declaró la mayoría de edad (la fecha de nacimiento no se conoce). */
  mayoriaDeclarada: boolean;
  nacionalidad: string;
  estadoCivil: string | null;
  hijos: number | null;
  esMadre: boolean;
  vecindadDepartamentoCodigo: string;
  vecindadMunicipioCodigo: string;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
  motivoSinIgss: string | null;
  localidadId: string;
  grupoDePagoId: string | null;
  formaDePago: FormaDeTrabajador;
  /** Nula sin cuenta, o si el usuario no puede ver el dato. */
  cuenta: CuentaDto | null;
  cuentaCambiadaEn: string | null;
  datosIncompletos: boolean;
  incompletoDesde: string | null;
  activo: boolean;
  /** Cómo se le paga según su condición de hoy (de ella sale quién cobra por jornal); no se escribe. `null` sin relación vigente. */
  tipoDePagoActual?: TipoDePago | null;
}

/** Una relación laboral de la persona. */
export interface RelacionDto extends DatosDeRelacion {
  id: string;
  /** El día en que se corrigió la fecha de ingreso, si se corrigió. */
  inicioCorregidoEn?: string | null;
  trabajadorId: string;
  fechaDeFin: string | null;
  causaDeFin: CausaDeFin | null;
  /** Solo con renuncia o mutuo acuerdo ratificados ante la Inspección General de Trabajo. */
  renunciaRatificadaEn: string | null;
  actaDeRatificacion: string | null;
  /** Naturaleza del puesto de su última condición (de ella sale `posible_contrato_indefinido`); no se escribe. */
  naturalezaDelPuesto: NaturalezaDeLaLabor | null;
  /** Una relación a plazo con novedades después de su fecha de fin estimada; no se escribe. */
  conNovedadesTrasElPlazo: boolean;
  /** Tiene un finiquito vigente ya pagado; no se escribe. */
  conFiniquito: boolean;
}

/** Un concepto de la condición con su nombre. Sin `montos.ver`, `valor` y `cantidad` van en `null`. */
export interface ConceptoDeCondicionDto {
  conceptoId: string;
  codigo: string;
  nombre: string;
  valor: string | null;
  cantidad: string | null;
  consentimientoEn: string | null;
  delPuesto: boolean;
}

/**
 * Una condición. Sin `planilla.montos.ver`, el salario, su unidad y los valores y cantidades de los conceptos van en
 * `null` (los proyecta `proyectarMontosDeCondicion`).
 */
export interface CondicionDto extends Omit<DatosDeCondicion, 'conceptos'> {
  id: string;
  relacionId: string;
  vigenteHasta: string | null;
  /** Cuándo se envió a la DGT la modificación que esta condición trae a un contrato escrito (CT art. 28). */
  fechaDeEnvioADgt: string | null;
  conceptos: ConceptoDeCondicionDto[];
  conceptosDeSistema: ConceptoDeSistemaDelPuesto[];
}

/** La ficha: la persona, sus relaciones y condiciones, y lo que conviene avisar (los avisos no llevan cifras). */
export interface FichaDeTrabajador {
  trabajador: TrabajadorDto;
  relaciones: RelacionDto[];
  condiciones: CondicionDto[];
  avisos: Array<AvisoDeTrabajador | AvisoDeContrato>;
  /** Solo al guardar una condición: lo que conviene saber de la que se guardó (pago mensual manual, salario bajo el mínimo, empresa sin inscribir). */
  avisosDeCondicion?: AvisoDeCondicion[];
}

/** Quién mira: qué montos y qué dato de cuenta puede ver o escribir. */
export interface VistaDelTrabajador {
  /** `planilla.montos.ver`. */
  verMontos: boolean;
  /** `planilla.trabajadores.cuenta-bancaria`: la cuenta completa y cambiarla. */
  verCuenta: boolean;
}

/**
 * Los datos de la ficha que escribe el usuario. La localidad y el grupo son los de la condición vigente. `cuenta`
 * ausente la deja como está (al crear, sin cuenta); `null` la quita; solo con `trabajadores.cuenta-bancaria`.
 */
export type DatosEscritosDeTrabajador = Omit<DatosDeTrabajador, 'localidadId' | 'grupoDePagoId' | 'cuenta'> & {
  cuenta?: DatosDeTrabajador['cuenta'];
};

/** Lo que se pide al elegir el puesto de una condición; lo no indicado se copia del puesto (§21.2). */
export interface SolicitudDeCondicion {
  vigenteDesde: string;
  puestoId: string;
  grupoDePagoId: string;
  localidadId: string;
  /** Ausente: el del puesto. */
  departamentoId?: string | null;
  /** Ajustes para la persona. Los de dinero exigen `montos.ver`. */
  ajustes?: Partial<
    Pick<
      DatosDeCondicion,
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
  /** Si se escribe, reemplaza la lista de conceptos (los del puesto se marcan `delPuesto`). */
  conceptos?: Array<Omit<ConceptoDeCondicionDto, 'codigo' | 'nombre' | 'delPuesto'>>;
}

/**
 * Lo que se pide de una relación nueva: sin `antiguedadDesde`, el servidor la propone (§23.7.4); si se pide otra distinta
 * de la propuesta, hace falta `motivoDeLaAntiguedad` (de 10 a 300 letras) y queda en la auditoría.
 */
export type SolicitudDeRelacion = Omit<DatosDeRelacion, 'antiguedadDesde'> & {
  antiguedadDesde: string | null;
  motivoDeLaAntiguedad?: string | null;
};

/** El alta completa: la ficha, su primera relación y su primera condición. */
export interface SolicitudDeTrabajador {
  trabajador: DatosEscritosDeTrabajador;
  relacion: SolicitudDeRelacion;
  /** Rige desde el inicio de la relación. */
  condicion: Omit<SolicitudDeCondicion, 'vigenteDesde'>;
  /** Casilla «declaro que es mayor de edad»; solo se usa si no hay fecha de nacimiento. */
  declaraMayoriaDeEdad?: boolean;
}

/** Una persona del lote de alta rápida: lo mínimo para que cobre (D22-17). */
export interface PersonaDeAltaRapida {
  nombres: string;
  apellidos: string;
  dpi: string | null;
  nit: string | null;
  sexo: Sexo;
  vecindadDepartamentoCodigo: string;
  vecindadMunicipioCodigo: string;
  /** Si no se sabe, la casilla de mayoría de edad (queda a nombre del usuario que da el alta). */
  fechaDeNacimiento: string | null;
  declaraMayoriaDeEdad: boolean;
  /** Madre trabajadora (solo con sexo F); por omisión no. */
  esMadre?: boolean;
}

/** El lote de alta rápida: la localidad, el puesto, el grupo y la fecha de inicio valen para todas las personas. */
export interface SolicitudDeAltaRapida {
  localidadId: string;
  puestoId: string;
  grupoDePagoId: string;
  fechaDeInicio: string;
  /** Por omisión, plazo fijo si la naturaleza del puesto es temporal e indefinido si es permanente. */
  tipoDeContrato?: DatosDeRelacion['tipoDeContrato'];
  fechaDeFinEstimada: string | null;
  /** La modalidad `hecho` de un contrato a plazo fijo: qué hecho le da fin (10 a 300 letras). */
  descripcionDelHecho?: string | null;
  /** Por omisión corre desde el inicio; otra fecha (carga inicial, D-6) exige `motivoDeLaAntiguedad`. */
  antiguedadDesde?: string | null;
  motivoDeLaAntiguedad?: string | null;
  /** Con ella el contrato es escrito y celebrado ese día; sin ella queda verbal. */
  fechaDeCelebracion?: string | null;
  personas: PersonaDeAltaRapida[];
  /** Con ella, reintentar el mismo lote no da de alta dos veces a las personas. */
  claveDeIdempotencia?: string;
}

export interface TrabajadorDeAltaRapida {
  trabajadorId: string;
  terceroId: string;
  nombre: string;
  codigo: string;
  /** Ya hay alguien con su nombre, sexo y municipio de vecindad en la empresa (no bloquea). */
  posibleDuplicado: boolean;
  datosIncompletos: boolean;
}
