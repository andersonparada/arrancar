import type {
  DatosDelPdfDeVacaciones,
  GoceParaConstancia,
  HojaDelGoce,
  ReciboDelGoce,
} from '../dto/constancia-de-vacaciones.dto.js';

/** Lo que se lee para las constancias; la base limita a lo que el usuario ve (localidad y grupo). */
export interface ConsultasDeConstanciasDeVacaciones {
  /** `null` si no es un goce vigente o el usuario no lo ve. */
  goce(novedadId: string): Promise<GoceParaConstancia | null>;
  /** El recibo que paga el goce; `null` si ninguna planilla lo calculó. */
  reciboDe(novedadId: string): Promise<ReciboDelGoce | null>;
  /** Los recibos de goces de la planilla, por nombre de la persona. */
  recibosDeLaPlanilla(planillaId: string): Promise<ReciboDelGoce[]>;
  puesto(condicionId: string): Promise<string>;
  /** Deja fijo en el goce lo que dirá su constancia. */
  guardarHoja(novedadId: string, hoja: HojaDelGoce): Promise<void>;
}

export interface GeneradorDePdfDeConstanciaDeVacaciones {
  generar(datos: DatosDelPdfDeVacaciones): Promise<Buffer>;
}
