import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { DatosDeAprobacion } from './planillas.tipos';

export interface PersonaSinAnotar {
  trabajadorId: string;
  nombre: string;
  /** Nula si no se sabe con cuál trabaja. */
  cuadrillaId: string | null;
  tipoDePago: string;
  fechas: string[];
}

export interface CuadrillaSinAnotar {
  cuadrillaId: string;
  nombre: string;
  fechas: string[];
}

export interface PersonaSinIgss {
  trabajadorId: string;
  nombre: string;
  conDpi: boolean;
  /** La inscripción de la empresa estaba en trámite al calcular. */
  enTramite: boolean;
}

/** Aguinaldo o Bono 14 que, con esta planilla, pasa de lo que corresponde. */
export interface PrestacionDeMas {
  trabajadorId: string;
  nombre: string;
  prestacion: 'aguinaldo' | 'bono_14';
  /** Primer día del período de la prestación. */
  periodo: string;
  /** No hay con qué calcular lo que corresponde y ya había pagos del período. */
  sinCalculo?: boolean;
  /** Lo dice el cómputo del finiquito: la diferencia no se descontó. */
  deComputo?: boolean;
  /** Pasa de lo que corresponde por menos de la tolerancia: no pide motivo. */
  tolerada?: boolean;
  /** La antigüedad de la persona es posterior al período. */
  ingreso?: string;
  /** Las cifras llegan solo a quien ve montos. */
  corresponde?: string | null;
  pagado?: string;
}

/** Una persona con un día común anotado en asueto o descanso. */
export interface PersonaEnDescanso {
  trabajadorId: string;
  nombre: string;
  /** Las horas que se pagarían con recargo. */
  horas: string;
  medioAsueto: boolean;
  /** De un destajo, lo producido con su unidad: «40 cajas». */
  producido?: string | null;
  /** Lo anotado en una jornada o en El día se corrige allí. */
  seCorrigeEn: 'jornada' | 'dia' | null;
  /** En una planilla aprobada, lo pagado de menos; solo a quien ve montos. */
  diferencia?: string;
}

/** En una planilla aprobada, a quien le faltó un asueto de la empresa; las cifras, solo a quien ve montos. */
export interface AsuetoSinPagar {
  trabajadorId: string;
  nombre: string;
  asueto?: string;
  septimo?: string;
}

export interface FechaEnDescanso {
  fecha: string;
  esAsueto: boolean;
  todaviaNoLlega?: boolean;
  personas: PersonaEnDescanso[];
}

export interface ArregloDeDiasEnDescanso {
  accion:
    | 'pagar_con_recargo'
    | 'no_trabajo'
    | 'descanso_otro_dia'
    | 'volver_dia_comun'
    | 'anotar_lo_producido'
    | 'otra_labor'
    | 'repartir_la_tarde'
    | 'responder_el_monto';
  fecha: string;
  motivo: string;
  personas: PersonaDelArreglo[];
  otroDia?: string;
  /** Con lo producido: el concepto por unidad. */
  conceptoId?: string;
  /** Las unidades de la tarde salieron del reparto propuesto. */
  estimado?: boolean;
}

export interface PersonaDelArreglo {
  trabajadorId: string;
  horas: string | null;
  cantidad?: string;
  tarifa?: string;
  por?: 'hora' | 'dia';
  /** Si el monto de la fecha es el recargo de la tarde. */
  esElRecargo?: boolean;
  /** Se quitan menos unidades de las que dicen las horas con recargo, y está confirmado. */
  confirmaDeMenos?: boolean;
}

/** Horas con recargo de quien trabajó a destajo, sin lo que produjo. */
export interface FechaConHorasSinProducir {
  fecha: string;
  /** `unidadesDelDia`: las ya anotadas ese día sin decir la parte («40 cajas»). */
  personas: { trabajadorId: string; nombre: string; horas: string; unidadesDelDia?: string | null }[];
}

/** Las unidades de un medio asueto que no se separaron en mañana y tarde. */
export interface FechaConUnidadesSinSeparar {
  fecha: string;
  personas: PersonaConUnidades[];
}

export interface PersonaConUnidades {
  trabajadorId: string;
  nombre: string;
  /** Nulo si son de varios conceptos. */
  unidades: string | null;
  unidad: string | null;
  /** Las horas de su jornada de un día. */
  jornada: string;
  seCorrigeEn: 'jornada' | 'dia' | null;
  /** Las horas con recargo ya anotadas ese día: las unidades pueden incluir las de la tarde. */
  yaConRecargo?: { horas: string; producido: string | null; contadas: string } | null;
  /** Un monto de salario extraordinario de la fecha sin responder; su cifra, solo a quien ve montos. */
  montoPorResponder?: { monto: string | null } | null;
  /** En una aprobada, lo que faltó con el reparto por horas; solo a quien ve montos. */
  diferencia?: string;
}

export interface ResultadoDelArreglo {
  resueltas: number;
  /** Quienes quedaron como estaban y por qué. */
  sinResolver?: { trabajadorId: string; nombre: string; motivo: string }[];
}

/** Trabajo con recargo en una fecha que ya no es de asueto ni de descanso. */
export interface FechaConRecargos {
  fecha: string;
  personas: { trabajadorId: string; nombre: string; horas: string; seCorrigeEn: 'jornada' | 'dia' | null }[];
}

/** Lo que se dice de una planilla calculada antes de aprobarla. */
export interface RevisionDeLaPlanilla {
  diasSinAnotar: { cuadrillas: CuadrillaSinAnotar[]; personas: PersonaSinAnotar[] };
  exigeMotivoDeDias: boolean;
  laboresSinDestino: string[];
  personasSinIgss: PersonaSinIgss[];
  exigeMotivoSinIgss: boolean;
  prestacionesDeMas?: PrestacionDeMas[];
  exigeMotivoPrestacionDeMas?: boolean;
  /** Personas de una de Bono 14 calculadas con datos incompletos, con los códigos de lo que les falta. */
  datosIncompletos?: { trabajadorId: string; nombre: string; avisos: string[] }[];
  exigeMotivoDatosIncompletos?: boolean;
  /** A quién le falta historia de comisiones; aprobar pide un motivo. */
  comisionesProvisionales?: string[];
  /** Asuetos que ya se pagan y todavía no llegan, con a cuántas personas. */
  asuetosPorVenir?: { fecha: string; personas: number }[];
  reglaDeAsuetoPorVenir?: 'avisar' | 'pedir_motivo' | 'impedir';
  localidadesSinDepartamento: { id: string; nombre: string; personas: number }[];
  /** Impiden aprobar; en una aprobada, lo que se pagó sin recargo. */
  diasEnDescanso?: FechaEnDescanso[];
  /** Impiden aprobar. */
  recargosEnDiaComun?: FechaConRecargos[];
  /** Impiden aprobar; en una aprobada, se pagaron con la hora mínima. */
  horasSinProducir?: FechaConHorasSinProducir[];
  /** Impiden aprobar; en una aprobada, se pagaron sin el 50 % de la tarde. */
  unidadesEnMedioAsueto?: FechaConUnidadesSinSeparar[];
  /** Si se propone repartir por horas. */
  proponerReparto?: boolean;
  asuetosSinPagar?: AsuetoSinPagar[];
  /** Con qué concepto anotar como monto lo que falte de recargo; nulo si la empresa no tiene ninguno. */
  conceptoParaElRecargo?: string | null;
}

export type DatosDeAprobacionConDias = DatosDeAprobacion & {
  motivoDiasSinAnotar?: string | null;
  motivoSinIgss?: string | null;
  motivoComision?: string | null;
  motivoPrestacionDeMas?: string | null;
  motivoDatosIncompletos?: string | null;
  motivoAsuetoPorVenir?: string | null;
};

export class ApiRevisionDePlanilla {
  constructor(private readonly http: ClienteHttp) {}

  obtener(planillaId: string) {
    return this.http.obtener<RevisionDeLaPlanilla>(`/planilla/planillas/${planillaId}/revision`);
  }

  /** Resuelve el día común de varias personas; la planilla vuelve a borrador. */
  resolverDiasEnDescanso(planillaId: string, arreglo: ArregloDeDiasEnDescanso) {
    const ruta = `/planilla/planillas/${planillaId}/dias-en-descanso`;
    return this.http.crear<ResultadoDelArreglo>(ruta, arreglo);
  }
}

export const apiRevisionDePlanilla = new ApiRevisionDePlanilla(clienteHttp);
