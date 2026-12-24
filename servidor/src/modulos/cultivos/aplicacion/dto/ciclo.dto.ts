import type { ClaseDeCiclo } from '../../dominio/reglas-de-clase.js';
import type { UnidadDeSuperficie } from '../../dominio/superficie.js';
import type { BaseDeLaCosecha } from '../../dominio/base-de-la-cosecha.js';

/** Una parcela de un ciclo tal como la ve el usuario; el área va en m² con dos decimales. */
export interface ParcelaDeCicloDto {
  parcelaId: string;
  parcelaCodigo: string;
  parcelaNombre: string;
  areaSembradaM2: string;
  cantidadOriginal: string | null;
  unidadOriginal: UnidadDeSuperficie | null;
  varasPorLadoDeCuerda: number | null;
  factorDeOcupacion: string;
}

/** Algo de la ficha del ciclo que conviene revisar; no bloquea. */
export interface AvisoDeCiclo {
  codigo: 'tierra_sembrada_dos_veces';
  mensaje: string;
}

/** Ciclo tal como lo ve el usuario en pantalla. */
export interface CicloDto {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  localidadNombre: string;
  clase: ClaseDeCiclo;
  cultivoId: string;
  cultivoNombre: string;
  variedadId: string | null;
  variedadNombre: string | null;
  destinoId: string | null;
  destinoNombre: string | null;
  plantacionId: string | null;
  plantacionCodigo: string | null;
  asociadoACicloId: string | null;
  divididoDeCicloId: string | null;
  fechaDeSiembraPlaneada: string;
  fechaDeSiembra: string | null;
  fechaDeCosechaEsperada: string | null;
  produccionEsperada: string | null;
  estado: 'planificado' | 'en_curso' | 'cerrado' | 'anulado';
  fechaDeCierre: string | null;
  saldoInicialEn: string | null;
  /** La base con que se reparte la renta en porcentaje; nula hasta la primera cosecha. */
  baseDeLaCosecha: BaseDeLaCosecha | null;
  observaciones: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  parcelas: ParcelaDeCicloDto[];
  /** Solo en la ficha, y solo si hay alguno. */
  avisos?: AvisoDeCiclo[];
}

/** Una parcela como se escribe: la cantidad en la unidad elegida (la calculadora de superficie). */
export interface SolicitudDeSuperficie {
  parcelaId: string;
  cantidad: string;
  unidad: UnidadDeSuperficie;
  /** Solo con la cuerda; si falta, se usa el de la configuración de Parcelas. */
  varasPorLadoDeCuerda: number | null;
}

/** Una parcela de un ciclo al guardar. */
export interface SolicitudDeParcelaDeCiclo extends SolicitudDeSuperficie {
  /** Si falta: 1 en un ciclo propio y 0 en un asociado (no recibe bolsa del reparto, §3.3). */
  factorDeOcupacion?: string | null;
}

/** Lo que se recibe para registrar un ciclo, ya validado en su forma. */
export interface SolicitudDeCiclo {
  codigo: string;
  nombre: string;
  localidadId: string;
  clase: ClaseDeCiclo;
  cultivoId: string;
  variedadId: string | null;
  destinoId: string | null;
  plantacionId: string | null;
  asociadoACicloId: string | null;
  fechaDeSiembraPlaneada: string;
  fechaDeCosechaEsperada: string | null;
  produccionEsperada: string | null;
  observaciones: string | null;
  parcelas: SolicitudDeParcelaDeCiclo[];
}

/** Lo que se recibe para cambiar un ciclo: nunca la clase, el código, la localidad, el cultivo ni la plantación. */
export type SolicitudDeEdicionDeCiclo = Omit<
  SolicitudDeCiclo,
  'codigo' | 'clase' | 'localidadId' | 'cultivoId' | 'plantacionId'
>;

/** Una fila del Excel de ciclos: el ciclo con una de sus parcelas. */
export interface FilaDeCicloDto extends Omit<SolicitudDeCiclo, 'parcelas'> {
  id: string;
  localidadNombre: string;
  cultivoNombre: string;
  variedadNombre: string | null;
  destinoNombre: string | null;
  plantacionCodigo: string | null;
  parcelaId: string;
  parcelaCodigo: string;
  cantidad: string;
  unidad: UnidadDeSuperficie;
  varasPorLadoDeCuerda: number | null;
  factorDeOcupacion: string;
}

/** Lo que se recibe para anular un ciclo. */
export interface SolicitudDeAnulacionDeCiclo {
  motivo: string;
}

/** Los filtros de la lista de ciclos. */
export interface FiltrosDeCiclos {
  localidadId?: string;
  cultivoId?: string;
  clase?: ClaseDeCiclo;
  estado?: CicloDto['estado'];
  parcelaId?: string;
  anio?: number;
}

/** Lo que una fila del Excel de ciclos trae para la carga inicial: la siembra real y un renglón del costo al corte. */
export interface CargaInicialDeFilaDeCiclo {
  /** La siembra real: con ella el ciclo entra «en curso» (solo la primera fila del ciclo). */
  fechaDeSiembra: string | null;
  /** El corte del costo acumulado; las filas siguientes del ciclo pueden dejarlo en blanco y usan el primero. */
  fechaDeCorte: string | null;
  rubroDelSaldoId: string | null;
  costoAcumulado: string | null;
}

/** Lo que trae una fila del Excel de ciclos: los datos del ciclo con una de sus parcelas y, si es carga inicial, su costo. */
export type SolicitudDeFilaDeCiclo = Omit<SolicitudDeCiclo, 'parcelas'> &
  SolicitudDeParcelaDeCiclo &
  CargaInicialDeFilaDeCiclo;
