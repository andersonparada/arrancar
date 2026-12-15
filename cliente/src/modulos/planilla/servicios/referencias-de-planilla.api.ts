import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Una localidad de la empresa para elegirla (exige `empresas.localidades.ver`). */
export interface LocalidadParaElegir {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
}

/** Una persona de Terceros para elegirla como trabajador (exige `terceros.ver`). */
export interface PersonaParaElegir {
  id: string;
  tipo: 'individual' | 'juridica';
  nombreMostrar: string;
  dpi: string | null;
  activo: boolean;
}

/** Las listas de otros módulos que Planilla necesita para sus selectores; cada una exige su permiso `.ver`. */
export class ApiReferenciasDePlanilla {
  constructor(private readonly http: ClienteHttp) {}

  localidades() {
    return this.http.obtener<LocalidadParaElegir[]>('/empresas/localidades');
  }

  /** Busca en el servidor por nombre; solo devuelve personas individuales. */
  async buscarPersonas(texto: string): Promise<PersonaParaElegir[]> {
    const encontradas = await this.http.obtener<PersonaParaElegir[]>('/terceros', { texto, activo: true });
    return encontradas.filter((tercero) => tercero.tipo === 'individual');
  }
}

export const apiReferenciasDePlanilla = new ApiReferenciasDePlanilla(clienteHttp);
