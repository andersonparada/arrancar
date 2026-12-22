import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que Cultivos necesita de una cuenta contable para elegirla en su configuración. */
export interface CuentaParaConfigurar {
  id: string;
  codigo: string;
  nombre: string;
  esDeDetalle: boolean;
  naturaleza: 'deudora' | 'acreedora';
  tipo: 'balance' | 'resultados';
  activo: boolean;
}

export class ApiCuentasParaConfigurar {
  constructor(private readonly http: ClienteHttp) {}

  /** La nomenclatura de Contabilidad (requiere poder verla). */
  listar() {
    return this.http.obtener<CuentaParaConfigurar[]>('/contabilidad/cuentas');
  }
}

export const apiCuentasParaConfigurar = new ApiCuentasParaConfigurar(clienteHttp);
