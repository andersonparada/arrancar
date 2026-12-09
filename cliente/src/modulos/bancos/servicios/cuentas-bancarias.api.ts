import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type TipoDeCuenta = 'monetaria' | 'ahorro' | 'tarjeta_de_credito';

/** Cuenta bancaria tal como lo manda el servidor. */
export interface CuentaBancaria {
  id: string;
  nombre: string;
  bancoId: string;
  numero: string;
  tipo: TipoDeCuenta;
  /** Solo en una tarjeta de crédito; en las demás cuentas vienen `null`. */
  limiteDeCredito: string | null;
  diaDeCorte: number | null;
  diasParaPagar: number | null;
  ultimos4: string | null;
  /** La tarjeta en la otra moneda de una tarjeta bimonetaria. */
  tarjetaPrincipalId: string | null;
  observaciones: string | null;
  activo: boolean;
  /** `GTQ` o la moneda extranjera de la cuenta: su saldo y los montos de sus movimientos van en ella. */
  moneda: string;
  bancoNombre: string | null;
  /** Créditos menos débitos vigentes, con dos decimales. */
  saldo: string;
}

export type DatosCuentaBancaria = Omit<CuentaBancaria, 'id' | 'bancoNombre' | 'saldo'>;

const RUTA = '/bancos/cuentas-bancarias';

export class ApiCuentasBancarias {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<CuentaBancaria[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<CuentaBancaria>(`${RUTA}/${id}`);
  }

  crear(datos: DatosCuentaBancaria) {
    return this.http.crear<CuentaBancaria>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosCuentaBancaria) {
    return this.http.reemplazar<CuentaBancaria>(`${RUTA}/${id}`, datos);
  }
}

export const apiCuentasBancarias = new ApiCuentasBancarias(clienteHttp);
