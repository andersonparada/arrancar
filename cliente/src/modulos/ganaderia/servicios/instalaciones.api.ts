import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type TipoDeInstalacion =
  'corral' | 'galpon' | 'porqueriza' | 'maternidad' | 'precebo' | 'aprisco' | 'caballeriza' | 'establo' | 'otro';

/** Instalación tal como lo manda el servidor. */
export interface Instalacion {
  id: string;
  localidadId: string;
  localidadNombre: string;
  nombre: string;
  tipo: TipoDeInstalacion;
  capacidad: number | null;
  activo: boolean;
  /** Las cabezas de los lotes abiertos que están hoy en ella. */
  cabezas: number;
}

export type DatosInstalacion = Omit<Instalacion, 'id' | 'localidadNombre' | 'cabezas'>;

const RUTA = '/ganaderia/instalaciones';

export class ApiInstalaciones {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Instalacion[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Instalacion>(`${RUTA}/${id}`);
  }

  crear(datos: DatosInstalacion) {
    return this.http.crear<Instalacion>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosInstalacion) {
    return this.http.reemplazar<Instalacion>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiInstalaciones = new ApiInstalaciones(clienteHttp);
