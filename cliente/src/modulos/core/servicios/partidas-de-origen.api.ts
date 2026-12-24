import { clienteHttp, type ClienteHttp } from './cliente-http';

/** Lo que hace falta de una partida para enlazarla desde el documento que la generó. */
export interface PartidaDeOrigen {
  id: string;
  numero: number | null;
  anioDeNumero: number | null;
}

export class ApiPartidasDeOrigen {
  constructor(private readonly http: ClienteHttp) {}

  de(origenModulo: string, origenDocumentoId: string) {
    return this.http.obtener<{ elementos: PartidaDeOrigen[] }>('/contabilidad/partidas', {
      origenModulo,
      origenDocumentoId,
    });
  }
}

export const apiPartidasDeOrigen = new ApiPartidasDeOrigen(clienteHttp);
