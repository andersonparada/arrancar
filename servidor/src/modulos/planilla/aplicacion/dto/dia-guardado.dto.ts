import type * as dia from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { PlanillaQueLaTomo } from '../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type { LugarDeTarjeta } from '../../dominio/dias-de-cuadrilla/lugar-de-la-tarjeta.js';
import type { SolicitudDeDia } from './dia-de-cuadrilla.dto.js';

export interface PersonaDelDiaGuardado {
  /** Con él se marca «No se le dio trabajo». */
  asistenciaId: string;
  sinTrabajoAsignado: boolean;
  trabajadorId: string;
  nombre: string;
  codigo: string;
  situacion: dia.SituacionDelDia;
  parte: string;
  medioDia: boolean;
  /** «Vino unas horas»; con ellas `medioDia` es falso. */
  horas: string | null;
  causaDelDiaIncompleto: dia.CausaDelDiaIncompleto | null;
  horasExtra: string | null;
  conSueldo: boolean;
  /** Horas del día corto entre su jornada; nula: no se le aplicó. */
  parteDeLaJornada: string | null;
  /** Con valor, sale con candado: no se puede cambiar desde el día. */
  enPlanilla: PlanillaQueLaTomo | null;
  revisiones: {
    id: string;
    causa: dia.CausaDeRevision;
    estado: dia.EstadoDeRevision;
    atencion: dia.AtencionDeRevision | null;
    horas: string | null;
  }[];
}

export interface TarjetaDelDiaGuardado {
  formaDeLaborId: string;
  orden: number;
  descripcion: string;
  dondeTexto: string | null;
  /** Solo en una labor de una siembra: se reenvía tal cual al corregir. */
  lugar?: LugarDeTarjeta;
  /** Se escogió «Trabajo general» habiendo siembras: se reenvía al corregir. */
  general?: true;
  modoDeCantidad: dia.ModoDeCantidad | null;
  totalDelGrupo: string | null;
  cadaUnoEnLoSuyo: boolean;
  renglones: {
    persona: string;
    parte: string;
    horas: string | null;
    cantidad: string | null;
    pendiente: boolean;
  }[];
}

/** Un día guardado: nunca precios, jornales ni importes, ni en la respuesta ni en la auditoría. */
export interface DiaGuardadoDto {
  id: string;
  cuadrillaId: string;
  cuadrilla: string;
  localidadId: string;
  fecha: string;
  version: number;
  estado: dia.EstadoDeDia;
  nadieTrabajo: boolean;
  /** El horario corto con que se anotó; nulo, día corriente. */
  horasDelDiaCorto: string | null;
  motivoDeAnulacion: string | null;
  personasQueNoVe: number;
  personas: PersonaDelDiaGuardado[];
  tarjetas: TarjetaDelDiaGuardado[];
}

/** El día completo como queda; la cuadrilla, la finca y la fecha son las del día y no se cambian. */
export interface SolicitudDeCorreccionDeDia extends Omit<SolicitudDeDia, 'cuadrillaId' | 'localidadId' | 'fecha'> {
  version: number;
  motivo: string | null;
}
