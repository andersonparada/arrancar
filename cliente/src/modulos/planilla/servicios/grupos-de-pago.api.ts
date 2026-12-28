import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Grupo de pago tal como lo manda el servidor. */
export interface GrupoDePago {
  id: string;
  codigo: string;
  nombre: string;
  periodicidad: 'mensual' | 'quincenal' | 'catorcenal' | 'semanal';
  /** En semanales y catorcenales, el primer día de un período de pago. */
  fechaAncla: string;
  /** El último día de la semana de trabajo (0 es domingo). */
  diaDeDescanso: number;
  /** Si la tiene, el grupo solo admite condiciones de esa localidad. */
  localidadId: string | null;
  activo: boolean;
}

/** La fecha va en semanales y catorcenales; el día de descanso, en los demás. */
export type DatosGrupoDePago = Omit<GrupoDePago, 'id' | 'fechaAncla' | 'diaDeDescanso'> & {
  fechaAncla?: string;
  diaDeDescanso?: number;
};

const RUTA = '/planilla/grupos-de-pago';

export class ApiGruposDePago {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<GrupoDePago[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<GrupoDePago>(`${RUTA}/${id}`);
  }

  crear(datos: DatosGrupoDePago) {
    return this.http.crear<GrupoDePago>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosGrupoDePago) {
    return this.http.reemplazar<GrupoDePago>(`${RUTA}/${id}`, datos);
  }

  /** Falla con 409 si el grupo ya tiene trabajadores o planillas. */
  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiGruposDePago = new ApiGruposDePago(clienteHttp);
