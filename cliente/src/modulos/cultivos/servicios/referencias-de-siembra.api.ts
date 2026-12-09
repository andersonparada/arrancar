import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Una localidad para elegir; Parcelas las ofrece sin pedir los permisos de Empresas. */
export interface LocalidadParaElegir {
  id: string;
  nombre: string;
}

/** Lo que Cultivos necesita de una parcela para sembrarla. */
export interface ParcelaParaSembrar {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  superficieUtilM2: string | null;
  activo: boolean;
}

export class ApiReferenciasDeSiembra {
  constructor(private readonly http: ClienteHttp) {}

  /** Las localidades que el usuario ve (requiere poder ver parcelas). */
  async localidades(): Promise<LocalidadParaElegir[]> {
    const catalogos = await this.http.obtener<{ localidades: LocalidadParaElegir[] }>('/parcelas/catalogos');
    return catalogos.localidades;
  }

  /** Las parcelas activas de una localidad. */
  parcelasDe(localidadId: string) {
    return this.http.obtener<ParcelaParaSembrar[]>('/parcelas/parcelas', { localidadId, soloActivas: 'true' });
  }
}

export const apiReferenciasDeSiembra = new ApiReferenciasDeSiembra(clienteHttp);
