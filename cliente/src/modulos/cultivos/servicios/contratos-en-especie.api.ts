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
  /** Con prórroga, la fecha de fin no cierra el contrato: sigue rigiendo mientras esté vigente. */
  prorrogaAutomatica: boolean;
  fechaDeTerminacion: string | null;
  formaDeRenta: 'dinero' | 'especie_cantidad' | 'especie_porcentaje' | null;
  periodicidad: string | null;
  cantidadPorPeriodo: string | null;
  unidadDeEspecie: string | null;
  porcentajeDeCosecha: string | null;
  producto: string | null;
  /** El producto de Inventarios pactado; nulo si el contrato no lo tiene. */
  articuloId: string | null;
  parcelas: Array<{ parcelaId: string; codigo: string; nombre: string }>;
}

/** Una división que entra con el terreno del contrato, y el contrato que hoy manda en ella en vez de este. */
export interface LoteDeContrato {
  parcelaId: string;
  madreId: string;
  codigo: string;
  nombre: string;
  mandaOtro: { numero: number } | null;
}

export class ApiContratosParaRenta {
  constructor(private readonly http: ClienteHttp) {}

  /**
   * Los contratos recibidos, vigentes y terminados (un terminado puede tener meses sin devengar); la pantalla se queda
   * con los que se pagan en especie (requiere ver contratos).
   */
  async recibidos(): Promise<ContratoParaRenta[]> {
    const pedir = (estado: 'vigente' | 'terminado') =>
      this.http.obtener<ContratoParaRenta[]>('/parcelas/contratos', { lado: 'recibido', estado });
    const [vigentes, terminados] = await Promise.all([pedir('vigente'), pedir('terminado')]);
    return [...vigentes, ...terminados];
  }

  /** Las divisiones que cubre el contrato: la siembra puede estar en ellas y no en la parcela escrita. */
  async lotes(contratoId: string): Promise<LoteDeContrato[]> {
    const ficha = await this.http.obtener<{ divisiones: LoteDeContrato[] }>(`/parcelas/contratos/${contratoId}`);
    return ficha.divisiones;
  }
}

export const apiContratosParaRenta = new ApiContratosParaRenta(clienteHttp);
