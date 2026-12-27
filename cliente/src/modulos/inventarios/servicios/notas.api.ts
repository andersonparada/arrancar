import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Un renglón del saldo inicial al que se le puede aplicar una nota; el costo es nulo sin permiso de verlo. */
export interface RenglonDeSaldo {
  movimientoId: string;
  articuloNombre: string;
  articuloCodigo: string;
  unidadBaseNombre: string;
  loteCodigo: string | null;
  bodegaId: string;
  bodegaNombre: string;
  fecha: string;
  quedan: string;
  costo: string | null;
}

/** Un flete (u otro costo adicional) ya repartido que la nota puede rebajar. */
export interface FleteDeLaNota {
  lineaId: string;
  documento: string;
  numeroDeLinea: number;
  descripcion: string | null;
  repartido: string;
  rebajado: string;
  neto: string;
  /** La parte de la nota que le corresponde. */
  propuesta: string;
}

/** Qué rebaja la nota. */
export type SobreDeLaNota =
  | { tipo: 'recepciones' }
  | { tipo: 'saldos_iniciales'; movimientoIds: string[] }
  | { tipo: 'costo_adicional'; lineaId: string };

export class ApiNotas {
  constructor(private readonly http: ClienteHttp) {}

  saldosIniciales(lineaId: string) {
    return this.http.obtener<RenglonDeSaldo[]>(`/inventarios/por-recibir/${lineaId}/saldos-iniciales`);
  }
}

export const apiNotas = new ApiNotas(clienteHttp);
