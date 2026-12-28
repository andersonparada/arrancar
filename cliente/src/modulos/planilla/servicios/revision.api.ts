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
}

export const apiRevisionDePlanilla = new ApiRevisionDePlanilla(clienteHttp);
