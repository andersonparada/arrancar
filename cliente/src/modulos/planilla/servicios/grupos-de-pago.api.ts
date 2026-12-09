import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Grupo de pago tal como lo manda el servidor. */
export interface GrupoDePago {
  id: string;
  codigo: string;
  nombre: string;
  periodicidad: 'mensual' | 'quincenal' | 'catorcenal' | 'semanal';
  fechaAncla: string;
  activo: boolean;
}

export type DatosGrupoDePago = Omit<GrupoDePago, 'id'>;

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
}

export const apiGruposDePago = new ApiGruposDePago(clienteHttp);
