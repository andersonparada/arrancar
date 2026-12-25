import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Cultivo tal como lo manda el servidor. */
export interface Cultivo {
  id: string;
  nombre: string;
  clase: 'anual' | 'permanente' | 'semipermanente';
  nombreCientifico: string | null;
  tratamientoDeSiembra: 'plantacion' | 'ciclo_productivo' | null;
  diasDeCiclo: number | null;
  mesesDeFormacion: number | null;
  diasAPrimeraCosecha: number | null;
  vidaProductivaMeses: number | null;
  unidadDeRendimiento: string | null;
  rendimientoEsperado: string | null;
  activo: boolean;
  /** Las clases de ciclo que se pueden sembrar de este cultivo; las calcula el servidor. */
  clasesDeCiclo: ('anual' | 'formacion' | 'campana' | 'productivo')[];
}

export type DatosCultivo = Omit<Cultivo, 'id' | 'clasesDeCiclo'>;

const RUTA = '/cultivos/cultivos';

export class ApiCultivos {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Cultivo[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Cultivo>(`${RUTA}/${id}`);
  }

  crear(datos: DatosCultivo) {
    return this.http.crear<Cultivo>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosCultivo) {
    return this.http.reemplazar<Cultivo>(`${RUTA}/${id}`, datos);
  }

  /** Solo si nadie lo usa; queda en la auditoría. */
  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiCultivos = new ApiCultivos(clienteHttp);
