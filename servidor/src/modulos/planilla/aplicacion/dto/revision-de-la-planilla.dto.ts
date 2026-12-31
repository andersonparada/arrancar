import type { DiasSinAnotar } from '../../dominio/dias-de-cuadrilla/dias-sin-anotar.tipos.js';
import type { PersonaConDatosIncompletos } from '../casos-uso/planillas/revision-de-datos-incompletos.js';
import type {
  FechaConDiasComunesDto,
  FechaConHorasSinProducirDto,
  FechaConRecargosDto,
  FechaConUnidadesSinSepararDto,
} from './dias-comunes.dto.js';
import type { PrestacionDeMas } from '../prestaciones-de-mas.js';
import type { LocalidadSinDepartamento, PersonaSinIgss } from '../puertos/puertos-de-recibos.js';

/** Lo que se dice de una planilla calculada antes de aprobarla. */
export interface RevisionDeLaPlanillaDto {
  diasSinAnotar: DiasSinAnotar;
  exigeMotivoDeDias: boolean;
  laboresSinDestino: string[];
  personasSinIgss: PersonaSinIgss[];
  exigeMotivoSinIgss: boolean;
  /** Aguinaldo o Bono 14 pagados por encima de lo que corresponde; las cifras, solo con `planilla.montos.ver`. */
  prestacionesDeMas: (Pick<PrestacionDeMas, 'trabajadorId' | 'nombre' | 'prestacion' | 'periodo'> & {
    /** No hay con qué calcular lo que corresponde y ya había pagos del período. */
    sinCalculo: boolean;
    /** Lo dice el cómputo del finiquito: la diferencia no se descontó. */
    deComputo: boolean;
    /** No pide motivo: pasa de lo que corresponde por menos de la tolerancia. */
    tolerada: boolean;
    /** La antigüedad es posterior al período. */
    ingreso?: string;
    corresponde?: string | null;
    pagado?: string;
  })[];
  exigeMotivoPrestacionDeMas: boolean;
  /** Quienes están calculados con los datos disponibles y qué les falta (solo en la de una prestación anual). */
  datosIncompletos: PersonaConDatosIncompletos[];
  exigeMotivoDatosIncompletos: boolean;
  /** Vacaciones y finiquito: a quién le falta historia de comisiones; aprobar pide un motivo (DET-5B). */
  comisionesProvisionales: string[];
  /** Asuetos pagados que todavía no llegan, con a cuántas personas. */
  asuetosPorVenir: { fecha: string; personas: number }[];
  reglaDeAsuetoPorVenir: 'avisar' | 'pedir_motivo' | 'impedir';
  /** Días comunes anotados en asueto o descanso: impiden aprobar; en una aprobada, lo que se pagó de menos. */
  diasEnDescanso: FechaConDiasComunesDto[];
  /** Horas con recargo a destajo sin lo producido: impiden aprobar (PL-MED). */
  horasSinProducir: FechaConHorasSinProducirDto[];
  /** Unidades de un medio asueto sin separar: impiden aprobar (PL-MED). */
  unidadesEnMedioAsueto: FechaConUnidadesSinSepararDto[];
  /** Si a esas unidades se les propone un reparto por horas. */
  proponerReparto: boolean;
  /** Trabajo con recargo en una fecha que ya es común: impide aprobar. */
  recargosEnDiaComun: FechaConRecargosDto[];
  /** En una aprobada, a quién le faltó un asueto de la empresa: lo paga su complementaria. */
  asuetosSinPagar: { trabajadorId: string; nombre: string; asueto?: string; septimo?: string }[];
  /** Con qué concepto anotar como monto lo que falte de recargo; nulo si la empresa no tiene ninguno. */
  conceptoParaElRecargo: string | null;
  /** Impiden aprobar. */
  localidadesSinDepartamento: LocalidadSinDepartamento[];
}
