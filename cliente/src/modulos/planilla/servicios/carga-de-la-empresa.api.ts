import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que Planilla necesita saber de la carga inicial de la empresa: desde cuándo corre y si ya se cerró. */
export interface CargaDeLaEmpresa {
  fechaDeInicio: string | null;
  cerrada: boolean;
}

/** La carga inicial de la empresa activa (la responde el módulo de Empresas). */
export class ApiCargaDeLaEmpresa {
  constructor(private readonly http: ClienteHttp) {}

  obtener(empresaId: string) {
    return this.http.obtener<CargaDeLaEmpresa>(`/empresas/${empresaId}/carga-inicial`);
  }
}

export const apiCargaDeLaEmpresa = new ApiCargaDeLaEmpresa(clienteHttp);
