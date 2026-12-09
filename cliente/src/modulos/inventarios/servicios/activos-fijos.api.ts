import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Un activo fijo para elegirlo como destino de una salida (INV-AF). */
export interface ActivoParaElegir {
  id: string;
  codigo: string;
  descripcion: string;
  tipoDeRegistro: 'activo' | 'bien_de_control' | 'de_terceros';
  estado: 'en_construccion' | 'en_uso' | 'dado_de_baja';
}

/** Los activos de Activos fijos que Inventarios ofrece como destino; la lista exige `activos-fijos.activos.ver`. */
export class ApiActivosParaSalidas {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<ActivoParaElegir[]>('/activos-fijos/activos');
  }
}

export const apiActivosParaSalidas = new ApiActivosParaSalidas(clienteHttp);
