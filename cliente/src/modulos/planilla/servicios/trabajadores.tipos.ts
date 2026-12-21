/** Los tipos de Trabajadores tal como los manda y los recibe el servidor. */
import type { ActividadDeSalarioMinimo } from './datos-patronales.api';
import type {
  ClaseDeTrabajo,
  ConceptoDeSistemaDelPuesto,
  DestinoDelCosto,
  Jornada,
  TipoDePago,
  UnidadDelSalario,
} from './puestos.api';

export type Sexo = 'F' | 'M';
export type FormaDePago = 'transferencia' | 'cheque' | 'efectivo';
export type TipoDeCuenta = 'monetaria' | 'ahorro';
export type TipoDeContrato = 'indefinido' | 'plazo_fijo' | 'obra_determinada';
export type ModalidadDelPlazo = 'fecha' | 'hecho';
export type CausaDeFin =
  | 'renuncia'
  | 'despido_justificado'
  | 'despido_injustificado'
  | 'despido_indirecto'
  | 'mutuo_acuerdo'
  | 'fin_de_plazo_u_obra'
  | 'fallecimiento'
  | 'otra';

/** La cuenta de la persona; sin `planilla.trabajadores.cuenta-bancaria` el número llega enmascarado. */
export interface Cuenta {
  banco: string;
  tipoDeCuenta: TipoDeCuenta;
  numeroDeCuenta: string;
}

/** Un trabajador tal como lo manda el servidor (nunca lleva el DPI). */
export interface Trabajador {
  id: string;
  terceroId: string;
  nombre: string;
  tieneDpi: boolean;
  codigo: string;
  sexo: Sexo;
  fechaDeNacimiento: string | null;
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
  formaDePago: FormaDePago;
  cuenta: Cuenta | null;
  cuentaCambiadaEn: string | null;
  datosIncompletos: boolean;
  incompletoDesde: string | null;
  activo: boolean;
  /** Cómo se le paga según su condición de hoy; `null` sin relación vigente. De él depende si se le anotan días. */
  tipoDePagoActual?: TipoDePago | null;
}

/** Lo que se escribe de una relación laboral. */
export interface DatosDeRelacion {
  fechaDeInicio: string;
  antiguedadDesde: string | null;
  motivoDeLaAntiguedad?: string | null;
  tipoDeContrato: TipoDeContrato;
  modalidadDelPlazo: ModalidadDelPlazo | null;
  descripcionDelHecho: string | null;
  fechaDeFinEstimada: string | null;
  contratoEscrito: boolean;
  fechaDeCelebracion: string | null;
  fechaDeEnvioADgt: string | null;
  constanciaVerbalEntregadaEn: string | null;
  observaciones: string | null;
}

/** Lo que se anota después de celebrar el contrato: el envío a la DGT (escrito) o la constancia (verbal). */
export interface PapelesDelContrato {
  fechaDeEnvioADgt: string | null;
  constanciaVerbalEntregadaEn: string | null;
}

export interface Relacion extends Omit<DatosDeRelacion, 'antiguedadDesde'> {
  id: string;
  trabajadorId: string;
  antiguedadDesde: string;
  fechaDeFin: string | null;
  causaDeFin: CausaDeFin | null;
  /** Solo con renuncia o mutuo acuerdo ratificados ante la Inspección General de Trabajo. */
  renunciaRatificadaEn: string | null;
  actaDeRatificacion: string | null;
  conNovedadesTrasElPlazo: boolean;
}

/** Un concepto de la condición; sin `montos.ver`, `valor` y `cantidad` llegan en `null`. */
export interface ConceptoDeCondicion {
  conceptoId: string;
  codigo: string;
  nombre: string;
  valor: string | null;
  cantidad: string | null;
  consentimientoEn: string | null;
  delPuesto: boolean;
}

/** Una condición de pago; sin `montos.ver`, el salario, su unidad y los valores llegan en `null`. */
export interface Condicion {
  id: string;
  relacionId: string;
  vigenteDesde: string;
  vigenteHasta: string | null;
  grupoDePagoId: string;
  localidadId: string;
  departamentoId: string | null;
  puestoId: string;
  nombreDelPuesto: string;
  ajustada: boolean;
  actividad: ActividadDeSalarioMinimo;
  jornada: Jornada;
  horasSemanales: string | null;
  tipoDePago: TipoDePago;
  claseDeTrabajo: ClaseDeTrabajo;
  salarioBase: string | null;
  unidadDelSalario: UnidadDelSalario | null;
  destinoDelCosto: DestinoDelCosto;
  fechaDeEnvioADgt: string | null;
  conceptos: ConceptoDeCondicion[];
  conceptosDeSistema: ConceptoDeSistemaDelPuesto[];
}

/** Algo que conviene saber al guardar una condición, sin que impida guardarla. */
export interface AvisoDeCondicion {
  codigo: string;
  mensaje: string;
}

/** La ficha completa: la persona, sus relaciones y condiciones, y los avisos (códigos) del servidor. */
export interface FichaDeTrabajador {
  trabajador: Trabajador;
  relaciones: Relacion[];
  condiciones: Condicion[];
  avisos: string[];
  avisosDeCondicion?: AvisoDeCondicion[];
  /** Solo al terminar la relación: los avisos que dejó la terminación (códigos). */
  avisosDeLaTerminacion?: string[];
}
