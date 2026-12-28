import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type RepeticionDeAsueto = 'anual' | 'unica';

/** Lo que se escribe de un asueto de la empresa; sin localidad rige en todas. */
export interface DatosDeAsuetoDeEmpresa {
  localidadId: string | null;
  nombre: string;
  repeticion: RepeticionDeAsueto;
  mes: number | null;
  dia: number | null;
  fecha: string | null;
  medioDia: boolean;
  activo: boolean;
}

/** Asueto de la empresa tal como lo manda el servidor. */
export interface AsuetoDeEmpresa extends DatosDeAsuetoDeEmpresa {
  id: string;
  localidadNombre: string | null;
}

/** Lo que responde un cambio: el asueto y los avisos que el servidor quiere que la persona lea. */
export type AsuetoDeEmpresaActualizado = AsuetoDeEmpresa & { avisos?: string[] };

/** Una localidad de la empresa, para elegirla. */
export interface LocalidadParaAsueto {
  id: string;
  nombre: string;
  activo: boolean;
}

const RUTA = '/planilla/asuetos-de-empresa';

export class ApiAsuetosDeEmpresa {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<AsuetoDeEmpresa[]>(RUTA);
  }

  crear(datos: DatosDeAsuetoDeEmpresa) {
    return this.http.crear<AsuetoDeEmpresaActualizado>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeAsuetoDeEmpresa) {
    return this.http.reemplazar<AsuetoDeEmpresaActualizado>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  /** Las localidades de la empresa (exige `empresas.localidades.ver`). */
  localidades() {
    return this.http.obtener<LocalidadParaAsueto[]>('/empresas/localidades');
  }
}

export const apiAsuetosDeEmpresa = new ApiAsuetosDeEmpresa(clienteHttp);
