import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  DatosDeAjusteDeLinea,
  DatosDeAnulacion,
  DatosDePlanillaNueva,
  FichaDeAprobacion,
  FiltroDePlanillas,
  Planilla,
  PlanillaDeFiniquito,
  Recibo,
  ResultadoDelCalculo,
  SugerenciaDePlanilla,
} from './planillas.tipos';
import type { JornadasDeLaPlanilla } from './jornadas.tipos';
import type { ComputoDeFiniquito } from './planillas-computos.tipos';

export type * from './planillas.tipos';

export interface LaboresSinPlanilla {
  hasta: string;
  labores: number;
  incompletas: number;
  /** Con las cargas y por confirmar; nulo para quien no ve montos. */
  estimado: string | null;
}

/** Lo mínimo de una planilla para elegirla en una lista (lo que usa el reporte). */
export type PlanillaDeLista = Pick<
  Planilla,
  'id' | 'tipo' | 'numero' | 'anio' | 'grupoDePagoId' | 'desde' | 'hasta' | 'fechaDePago' | 'estado' | 'totalNeto'
>;

import type { DatosDeAprobacionConDias } from './revision.api';

const RUTA = '/planilla/planillas';

/** Las planillas: lista, ficha, crear, calcular, aprobar y anular. Cada ruta exige el permiso de su acción. */
export class ApiPlanillas {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtro: FiltroDePlanillas = {}) {
    return this.http.obtener<Planilla[]>(RUTA, { ...filtro });
  }

  obtener(id: string) {
    return this.http.obtener<Planilla>(`${RUTA}/${id}`);
  }

  /** Las labores de meses anteriores que siguen sin planilla aprobada. */
  laboresSinPlanilla() {
    return this.http.obtener<LaboresSinPlanilla>('/planilla/labores-sin-planilla');
  }

  sugerir(grupoDePagoId: string) {
    return this.http.obtener<SugerenciaDePlanilla>(`${RUTA}/sugerencia`, { grupoDePagoId });
  }

  crear(datos: DatosDePlanillaNueva) {
    return this.http.crear<Planilla>(RUTA, datos);
  }

  /** Crea en borrador la planilla de finiquito: el rango son las fechas de fin de quienes se liquidan (hasta 31 días). */
  crearFiniquito(datos: DatosDePlanillaNueva) {
    return this.http.crear<PlanillaDeFiniquito>(`${RUTA}/finiquito`, datos);
  }

  /** El detalle de cada prestación de los recibos de un finiquito; vacío si la planilla es de otro tipo. */
  computos(id: string) {
    return this.http.obtener<ComputoDeFiniquito[]>(`${RUTA}/${id}/computos-de-finiquito`);
  }

  /** Solo en una de vacaciones en borrador: el devengo y el mes del IGSS siguen la fecha de pago. */
  cambiarFechaDePago(id: string, fechaDePago: string) {
    return this.http.reemplazar<Planilla>(`${RUTA}/${id}/fecha-de-pago`, { fechaDePago });
  }

  /** Descarta un borrador o una calculada. */
  descartar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  calcular(id: string) {
    return this.http.crear<ResultadoDelCalculo>(`${RUTA}/${id}/calcular`);
  }

  volverABorrador(id: string) {
    return this.http.crear<Planilla>(`${RUTA}/${id}/volver-a-borrador`);
  }

  aprobar(id: string, datos: DatosDeAprobacionConDias) {
    return this.http.crear<Planilla>(`${RUTA}/${id}/aprobar`, datos);
  }

  anular(id: string, datos: DatosDeAnulacion) {
    return this.http.crear<Planilla>(`${RUTA}/${id}/anular`, datos);
  }

  complementaria(id: string, fechaDePago: string | null) {
    return this.http.crear<Planilla>(`${RUTA}/${id}/complementaria`, { fechaDePago });
  }

  /** Lo de las cuadrillas que la planilla todavía no paga. */
  jornadasDeCuadrilla(id: string) {
    return this.http.obtener<JornadasDeLaPlanilla>(`${RUTA}/${id}/jornadas-de-cuadrilla`);
  }

  recibos(id: string) {
    return this.http.obtener<Recibo[]>(`${RUTA}/${id}/recibos`);
  }

  cambios(id: string) {
    return this.http.obtener<FichaDeAprobacion>(`${RUTA}/${id}/cambios-desde-la-ultima`);
  }

  ajustarLinea(ids: { planillaId: string; reciboId: string; lineaId: string }, datos: DatosDeAjusteDeLinea) {
    const { planillaId, reciboId, lineaId } = ids;
    return this.http.modificar<Recibo>(`${RUTA}/${planillaId}/recibos/${reciboId}/lineas/${lineaId}`, datos);
  }
}

export const apiPlanillas = new ApiPlanillas(clienteHttp);
