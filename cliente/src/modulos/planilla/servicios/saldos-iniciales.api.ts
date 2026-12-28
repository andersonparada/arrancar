import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Los montos y días que se cargan de una persona; viajan como texto con dos decimales. */
export interface DatosDeSaldoInicial {
  ordinarioDesdeDic: string;
  ordinarioDesdeJul: string;
  promedioUltimos6Meses: string;
  diasDeVacacionesPendientes: string;
  /** Del año de servicio sin cumplir al corte, ya gozados; `null`, ninguno. */
  diasGozadosACuenta: string | null;
  /** Días suspendidos hasta el corte; `null` si nadie los declaró (distinto de cero). */
  diasSuspendidosDesdeDic: string | null;
  diasSuspendidosDesdeJul: string | null;
  provisionAguinaldo: string;
  provisionBono14: string;
  provisionVacaciones: string;
  provisionIndemnizacion: string;
  isrRetenidoEnElAnio: string;
  aguinaldoPagadoDelPeriodo: string;
  bono14PagadoDelPeriodo: string;
  promedioDiarioDeVacaciones: string;
  aguinaldoPendientePeriodoAnterior: string;
  bono14PendientePeriodoAnterior: string;
}

/** Un saldo inicial tal como lo manda el servidor. */
export interface SaldoInicial extends DatosDeSaldoInicial {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  trabajadorCodigo: string;
  relacionId: string;
  fechaDeInicioDeLaRelacion: string;
  fechaDeCorte: string;
}

/**
 * El cuadre propio de Planilla: la suma de cada provisión de los saldos que el usuario ve. `parcial` dice que hay saldos de
 * localidades o grupos que no ve, así que no es el total de toda la empresa.
 */
export interface TotalesDeProvisiones {
  saldos: number;
  aguinaldo: string;
  bono14: string;
  vacaciones: string;
  indemnizacion: string;
  parcial: boolean;
}

/**
 * Con el pendiente del período anterior en Q0, quien guarda confirma que se pagó en su totalidad (una vez para el aguinaldo y
 * otra para el Bono 14): el finiquito no vuelve a pagar un período que el saldo da por saldado. No se guarda.
 */
export interface ConfirmacionesDePendienteEnCero {
  aguinaldoPendienteEnCeroConfirmado?: boolean;
  bono14PendienteEnCeroConfirmado?: boolean;
}

/** Lo que se envía al guardar: los montos escritos (los que faltan valen cero) y las confirmaciones. */
export type DatosParaGuardar = Partial<DatosDeSaldoInicial> & ConfirmacionesDePendienteEnCero;

/** Lo que se manda al cargar: de quién es y sus montos. */
export type SaldoInicialNuevo = DatosParaGuardar & { trabajadorId: string };

const RUTA = '/planilla/saldos-iniciales';

/** Saldos iniciales de planilla: lo que cada persona traía al día de corte de la carga inicial. */
export class ApiSaldosIniciales {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<SaldoInicial[]>(RUTA);
  }

  totales() {
    return this.http.obtener<TotalesDeProvisiones>(`${RUTA}/totales`);
  }

  /** El Excel del cuadre: una fila por tipo de provisión, con su alcance. */
  exportarTotales() {
    return this.http.descargar(`${RUTA}/totales/exportar`);
  }

  cargar(datos: SaldoInicialNuevo) {
    return this.http.crear<SaldoInicial>(RUTA, datos);
  }

  corregir(id: string, datos: DatosParaGuardar) {
    return this.http.reemplazar<SaldoInicial>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiSaldosIniciales = new ApiSaldosIniciales(clienteHttp);
