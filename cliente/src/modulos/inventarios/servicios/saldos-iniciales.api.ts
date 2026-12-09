import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { TipoDeInventario } from './articulos.api';
import type { MetodoDeCosteo } from './metodo-de-costeo.api';

/** Un renglón de saldo inicial. Sin `inventarios.costos.ver`, los costos llegan en `null`. */
export interface SaldoInicial {
  /** El del movimiento del kardex. */
  id: string;
  documentoId: string;
  documentoNumero: number;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  tipoDeInventario: TipoDeInventario;
  bodegaId: string;
  bodegaCodigo: string;
  bodegaNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  loteVencimiento: string | null;
  /** Como se escribió, en `unidadId`. */
  cantidad: string;
  unidadId: string;
  unidadNombre: string;
  cantidadBase: string;
  unidadBaseNombre: string;
  costoTotal: string | null;
  costoUnitario: string | null;
  fechaDeCapa: string;
  /** Solo al registrar: recomendaciones que no impidieron guardar (el umbral de Activos fijos, AFI-9). */
  avisos?: string[];
}

export interface TotalesDeSaldos {
  renglones: number;
  articulos: number;
  valor: string | null;
}

/** La pantalla: el estado de la carga inicial, el método de costeo y los renglones que el usuario ve. */
export interface PantallaDeSaldos {
  fechaDeInicio: string | null;
  /** El día anterior al inicio. */
  fechaDelSaldo: string | null;
  cargaCerrada: boolean;
  metodo: { elegido: boolean; metodo: MetodoDeCosteo };
  totales: TotalesDeSaldos;
  saldos: SaldoInicial[];
}

/** Un renglón que se manda: el lote se escribe por su código (el servidor lo busca o lo crea). */
export interface DatosDeSaldoInicial {
  articuloId: string;
  bodegaId: string;
  loteCodigo: string | null;
  loteVencimiento: string | null;
  cantidad: string;
  /** `null` es la unidad base del artículo. */
  unidadId: string | null;
  costoTotal: string;
  /** `null`: el día del saldo. */
  fechaDeCapa: string | null;
}

const RUTA = '/inventarios/saldos-iniciales';

export class ApiSaldosIniciales {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  obtener() {
    return this.http.obtener<PantallaDeSaldos>(RUTA);
  }

  registrar(datos: DatosDeSaldoInicial) {
    return this.http.crear<SaldoInicial>(RUTA, datos);
  }

  corregir(id: string, datos: DatosDeSaldoInicial) {
    return this.http.reemplazar<SaldoInicial>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiSaldosIniciales = new ApiSaldosIniciales(clienteHttp);
