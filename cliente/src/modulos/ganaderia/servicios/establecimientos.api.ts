import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { Especie } from '../composables/especies';

/** Establecimiento pecuario tal como lo manda el servidor. */
export interface Establecimiento {
  id: string;
  localidadId: string;
  /** El nombre de la finca (solo lectura). */
  localidadNombre: string;
  cue: string | null;
  inscritoEnMaga: boolean;
  fechaDeInscripcion: string | null;
  georreferenciadoAnteSat: boolean;
  tenencia: 'propia' | 'arrendada' | 'ajena';
  titularId: string | null;
  titular: string | null;
  especies: Especie[];
  observaciones: string | null;
}

export type DatosEstablecimiento = Omit<Establecimiento, 'id' | 'localidadNombre'>;

const RUTA = '/ganaderia/establecimientos';

export class ApiEstablecimientos {
  constructor(private readonly http: ClienteHttp) {}

  /** Solo exportar: son pocos y no se importan. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Establecimiento[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Establecimiento>(`${RUTA}/${id}`);
  }

  crear(datos: DatosEstablecimiento) {
    return this.http.crear<Establecimiento>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosEstablecimiento) {
    return this.http.reemplazar<Establecimiento>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiEstablecimientos = new ApiEstablecimientos(clienteHttp);
