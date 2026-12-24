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

/** Una cuenta bancaria de Bancos desde la que se puede pagar (exige `bancos.cuentas-bancarias.ver`). */
export interface CuentaParaPagar {
  id: string;
  nombre: string;
  bancoNombre: string | null;
  tipo: 'monetaria' | 'ahorro' | 'tarjeta_de_credito';
  moneda: string;
  activo: boolean;
}

/** Una chequera de Bancos (exige `bancos.chequeras.ver`). */
export interface ChequeraParaPagar {
  id: string;
  cuentaBancariaNombre: string;
  serie: string | null;
  desde: number;
  hasta: number;
  activa: boolean;
  deApertura: boolean;
  disponibles: number;
}

/** Las listas de otros módulos que Planilla necesita para sus selectores; cada una exige su permiso `.ver`. */
export class ApiReferenciasDePlanilla {
  constructor(private readonly http: ClienteHttp) {}

  localidades() {
    return this.http.obtener<LocalidadParaElegir[]>('/empresas/localidades');
  }

  /** Busca en el servidor por nombre, entre personas y empresas (bancos, cooperativas, sindicatos…). */
  buscarTerceros(texto: string): Promise<PersonaParaElegir[]> {
    return this.http.obtener<PersonaParaElegir[]>('/terceros', { texto, activo: true });
  }

  /** Como `buscarTerceros`, pero solo personas individuales: quien puede ser trabajador. */
  async buscarPersonas(texto: string): Promise<PersonaParaElegir[]> {
    return (await this.buscarTerceros(texto)).filter((tercero) => tercero.tipo === 'individual');
  }

  /** Todos los terceros activos (personas y empresas), para elegir a quien se le cobra un faltante. */
  tercerosActivos() {
    return this.http.obtener<PersonaParaElegir[]>('/terceros', { activo: true });
  }

  cuentasBancarias() {
    return this.http.obtener<CuentaParaPagar[]>('/bancos/cuentas-bancarias');
  }

  chequeras() {
    return this.http.obtener<ChequeraParaPagar[]>('/bancos/chequeras');
  }
}

export const apiReferenciasDePlanilla = new ApiReferenciasDePlanilla(clienteHttp);
