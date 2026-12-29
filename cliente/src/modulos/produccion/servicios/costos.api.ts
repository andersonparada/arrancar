import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

const RUTA = '/produccion/pregunta-de-costos';
const RUTA_DE_COSTOS = '/produccion/costos';

export interface LoteConCostosPendientes {
  ordenId: string;
  anio: number;
  numero: number;
  recetaNombre: string;
  /** Lo que cambia su costo: positivo sube, negativo baja. */
  monto: string;
}

export interface PuestaAlDiaHecha extends LoteConCostosPendientes {
  id: string;
  fecha: string;
  estado: 'vigente' | 'anulada';
}

export interface CostosPorPonerAlDia {
  pendientes: LoteConCostosPendientes[];
  actualizaciones: PuestaAlDiaHecha[];
  /** Sin todas las bodegas no se puede poner al día ni deshacer. */
  veTodasLasBodegas: boolean;
}

export class ApiCostos {
  constructor(private readonly http: ClienteHttp) {}

  /** Si todavía falta decidir si los sueldos y el gas entran al costo. */
  pregunta() {
    return this.http.obtener<{ preguntar: boolean }>(RUTA);
  }

  contestar(incluir: boolean) {
    return this.http.crear<void>(RUTA, { incluir });
  }

  consultar() {
    return this.http.obtener<CostosPorPonerAlDia>(RUTA_DE_COSTOS);
  }

  ponerAlDia() {
    return this.http.crear<{ actualizaciones: number; lotesPendientes: number }>(`${RUTA_DE_COSTOS}/poner-al-dia`, {});
  }

  deshacer(actualizacionId: string, motivo: string) {
    return this.http.crear<void>(`${RUTA_DE_COSTOS}/actualizaciones/${actualizacionId}/deshacer`, { motivo });
  }
}

export const apiCostos = new ApiCostos(clienteHttp);
