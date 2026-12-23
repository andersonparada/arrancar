import { clienteHttp, type ClienteHttp, type Consulta } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

const RUTA = '/cuentas-por-cobrar/reportes';

interface TerceroConCliente {
  nombreMostrar: string;
  nit: string | null;
  cliente: { id: string; activo: boolean } | null;
}

export interface ClienteDelReporte {
  id: string;
  nombre: string;
  activo: boolean;
}

/** Los reportes de cartera: la pantalla y su Excel piden lo mismo con los mismos filtros. */
export class ApiReportesDeCartera {
  constructor(private readonly http: ClienteHttp) {}

  ver<Salida>(reporte: string, consulta: Consulta) {
    return this.http.obtener<Salida>(`${RUTA}/${reporte}`, consulta);
  }

  exportar(reporte: string, consulta: Consulta) {
    return intercambioDe(this.http, `${RUTA}/${reporte}`).exportar(consulta);
  }

  /** Todos los clientes, también los inactivos: pueden tener saldo o historia. */
  async clientes(): Promise<ClienteDelReporte[]> {
    const terceros = await this.http.obtener<TerceroConCliente[]>('/terceros', { papel: 'cliente' });
    return terceros.flatMap(({ nombreMostrar, cliente }) =>
      cliente ? [{ id: cliente.id, nombre: nombreMostrar, activo: cliente.activo }] : [],
    );
  }
}

export const apiReportesDeCartera = new ApiReportesDeCartera(clienteHttp);
