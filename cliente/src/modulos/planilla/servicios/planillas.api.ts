import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type EstadoDePlanilla = 'borrador' | 'calculada' | 'aprobada' | 'pagada' | 'anulada';

/** Una planilla como la manda el servidor; los totales vienen en `null` sin permiso de ver montos. */
export interface PlanillaDeLista {
  id: string;
  numero: number;
  anio: number;
  grupoDePagoId: string;
  desde: string;
  hasta: string;
  fechaDePago: string;
  estado: EstadoDePlanilla;
  totalNeto: string | null;
}

const RUTA = '/planilla/planillas';

/** Las planillas de la empresa (por ahora solo se consulta la lista, para elegir cuál imprimir). */
export class ApiPlanillas {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<PlanillaDeLista[]>(RUTA);
  }
}

export const apiPlanillas = new ApiPlanillas(clienteHttp);
