import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Jornalero tal como lo manda el servidor. */
export interface Jornalero {
  id: string;
  nombre: string;
  dpi: string | null;
  /** El tercero con el que se vinculó (lo hace Planilla); la pantalla lo conserva al guardar. */
  terceroId: string | null;
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
  activo: boolean;
}

export type DatosJornalero = Omit<Jornalero, 'id'>;

const RUTA = '/cultivos/jornaleros';

export class ApiJornaleros {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Jornalero[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Jornalero>(`${RUTA}/${id}`);
  }

  crear(datos: DatosJornalero) {
    return this.http.crear<Jornalero>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosJornalero) {
    return this.http.reemplazar<Jornalero>(`${RUTA}/${id}`, datos);
  }

  /** Solo si nadie lo usa; queda en la auditoría. */
  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiJornaleros = new ApiJornaleros(clienteHttp);
