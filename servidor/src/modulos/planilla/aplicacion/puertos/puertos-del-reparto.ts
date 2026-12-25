import type { TrabajoDeLaPersona } from '../../dominio/reparto/tipos.js';

/** De quiénes y de qué fechas se lee el trabajo. */
export interface ConsultaDelTrabajo {
  /** La planilla que se reparte: lo suyo no cuenta como «ya repartido». */
  planillaId: string;
  trabajadorIds: string[];
  desde: string;
  hasta: string;
  /** Las novedades que pagan los recibos: traen sus días aunque sean de antes. */
  novedadIds: string[];
}

export interface LecturasDelReparto {
  /** Por trabajador; quien no tiene días de cuadrilla no aparece. */
  trabajoDe(consulta: ConsultaDelTrabajo): Promise<Map<string, TrabajoDeLaPersona>>;
}
