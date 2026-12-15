import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  DatosDeAjusteDeLinea,
  DatosDeAnulacion,
  DatosDeAprobacion,
  DatosDePlanillaNueva,
  FichaDeAprobacion,
  FiltroDePlanillas,
  Planilla,
  Recibo,
  ResultadoDelCalculo,
  SugerenciaDePlanilla,
} from './planillas.tipos';

export type * from './planillas.tipos';

/** Lo mínimo de una planilla para elegirla en una lista (lo que usa el reporte). */
export type PlanillaDeLista = Pick<
  Planilla,
  'id' | 'numero' | 'anio' | 'grupoDePagoId' | 'desde' | 'hasta' | 'fechaDePago' | 'estado' | 'totalNeto'
>;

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

  sugerir(grupoDePagoId: string) {
    return this.http.obtener<SugerenciaDePlanilla>(`${RUTA}/sugerencia`, { grupoDePagoId });
  }

  crear(datos: DatosDePlanillaNueva) {
    return this.http.crear<Planilla>(RUTA, datos);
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

  aprobar(id: string, datos: DatosDeAprobacion) {
    return this.http.crear<Planilla>(`${RUTA}/${id}/aprobar`, datos);
  }

  anular(id: string, datos: DatosDeAnulacion) {
    return this.http.crear<Planilla>(`${RUTA}/${id}/anular`, datos);
  }

  complementaria(id: string, fechaDePago: string | null) {
    return this.http.crear<Planilla>(`${RUTA}/${id}/complementaria`, { fechaDePago });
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
