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
  accion: 'pagar_con_recargo' | 'no_trabajo' | 'descanso_otro_dia' | 'volver_dia_comun';
  fecha: string;
  motivo: string;
  personas: { trabajadorId: string; horas: string | null }[];
  otroDia?: string;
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
  localidadesSinDepartamento: { id: string; nombre: string; personas: number }[];
  /** Impiden aprobar; en una aprobada, lo que se pagó sin recargo. */
  diasEnDescanso?: FechaEnDescanso[];
  /** Impiden aprobar. */
  recargosEnDiaComun?: FechaConRecargos[];
  asuetosSinPagar?: AsuetoSinPagar[];
  /** Con qué concepto anotar como monto lo que falte de recargo; nulo si la empresa no tiene ninguno. */
  conceptoParaElRecargo?: string | null;
}

export type DatosDeAprobacionConDias = DatosDeAprobacion & {
  motivoDiasSinAnotar?: string | null;
  motivoSinIgss?: string | null;
  motivoPrestacionDeMas?: string | null;
  motivoDatosIncompletos?: string | null;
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
