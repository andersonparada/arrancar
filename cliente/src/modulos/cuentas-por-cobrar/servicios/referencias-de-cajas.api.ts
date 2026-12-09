import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Una localidad o una bodega para elegirla. */
export interface ReferenciaParaElegir {
  id: string;
  nombre: string;
  activo: boolean;
}

/** Las listas que la caja puede enlazar; cada una exige su permiso `.ver` (y la de bodegas, Inventarios activo). */
export class ApiReferenciasDeCajas {
  constructor(private readonly http: ClienteHttp) {}

  localidades() {
    return this.http.obtener<ReferenciaParaElegir[]>('/empresas/localidades');
  }

  bodegas() {
    return this.http.obtener<ReferenciaParaElegir[]>('/inventarios/bodegas');
  }
}

export const apiReferenciasDeCajas = new ApiReferenciasDeCajas(clienteHttp);
