import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que Cultivos necesita de un activo fijo para elegirlo como la máquina de una labor. */
export interface ActivoParaLabor {
  id: string;
  codigo: string;
  descripcion: string;
  estado: 'en_construccion' | 'en_uso' | 'dado_de_baja';
}

export class ApiActivosParaLabores {
  constructor(private readonly http: ClienteHttp) {}

  /** Los activos de Activos fijos (requiere poder verlos y que el módulo esté activo). */
  listar() {
    return this.http.obtener<ActivoParaLabor[]>('/activos-fijos/activos');
  }
}

export const apiActivosParaLabores = new ApiActivosParaLabores(clienteHttp);
