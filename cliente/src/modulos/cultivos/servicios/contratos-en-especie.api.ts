import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que Cultivos necesita de un contrato de Parcelas para devengar su renta en especie. */
export interface ContratoParaRenta {
  id: string;
  numero: number;
  anioDeNumero: number;
  localidadId: string;
  localidadNombre: string;
  contraparte: string;
  clase: string;
  estado: 'vigente' | 'terminado' | 'anulado';
  fechaDeInicio: string;
  fechaDeFin: string | null;
  fechaDeTerminacion: string | null;
  formaDeRenta: 'dinero' | 'especie_cantidad' | 'especie_porcentaje' | null;
  periodicidad: string | null;
  cantidadPorPeriodo: string | null;
  unidadDeEspecie: string | null;
  porcentajeDeCosecha: string | null;
  producto: string | null;
  parcelas: Array<{ parcelaId: string; codigo: string; nombre: string }>;
}

export class ApiContratosParaRenta {
  constructor(private readonly http: ClienteHttp) {}

  /** Los contratos recibidos y vigentes; la pantalla se queda con los que se pagan en especie (requiere ver contratos). */
  recibidosVigentes() {
    return this.http.obtener<ContratoParaRenta[]>('/parcelas/contratos', { lado: 'recibido', estado: 'vigente' });
  }
}

export const apiContratosParaRenta = new ApiContratosParaRenta(clienteHttp);
