import type { CausaDePerdida, SoporteDePerdida } from '../../dominio/datos-de-perdida.js';

/** Una recomendación que no impide guardar la pérdida (`diseno-cultivos.md` §3.8, corrección 11). */
export interface AvisoDePerdida {
  codigo: 'perdida_sin_acta' | 'soporte_de_ejercicio_anterior';
  mensaje: string;
}

/** La superficie afectada de una parcela del ciclo. */
export interface ParcelaAfectadaDto {
  parcelaId: string;
  parcelaCodigo: string;
  superficieM2: string;
}

/** Una pérdida tal como se ve en pantalla. El monto va como texto y es nulo para quien no tiene `costos.ver`. */
export interface PerdidaDto {
  id: string;
  anio: number;
  numero: number;
  cicloId: string;
  cicloCodigo: string;
  localidadId: string;
  fecha: string;
  causa: CausaDePerdida;
  detalle: string | null;
  superficieAfectadaM2: string;
  porcentaje: string | null;
  monto: string | null;
  soporte: SoporteDePerdida;
  referenciaDelSoporte: string | null;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** Tiene el acta (o el documento del soporte) escaneada. */
  tieneActa: boolean;
  parcelas: ParcelaAfectadaDto[];
  avisos: AvisoDePerdida[];
}

/** Lo que se recibe para registrar una pérdida, ya validado en su forma: el porcentaje o el monto, uno solo. */
export interface SolicitudDePerdida {
  cicloId: string;
  fecha: string;
  causa: CausaDePerdida;
  detalle: string | null;
  parcelas: Array<{ parcelaId: string; superficieM2: string }>;
  porcentaje: string | null;
  monto: string | null;
  soporte: SoporteDePerdida;
  referenciaDelSoporte: string | null;
}

export interface FiltrosDePerdidas {
  cicloId?: string;
  localidadId?: string;
  causa?: CausaDePerdida;
  desde?: string;
  hasta?: string;
  incluirAnuladas?: boolean;
}

/** Quién mira: sin `costos.ver` no ve el monto ni escribe uno. */
export interface VistaDePerdidas {
  verCostos: boolean;
}
