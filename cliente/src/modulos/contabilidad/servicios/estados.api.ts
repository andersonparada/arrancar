import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/*
 * Los estados financieros que arma el servidor. El dinero viaja como texto con dos decimales: en el balance el activo,
 * el pasivo y el patrimonio son positivos en su saldo natural; en el estado de resultados los ingresos son positivos y
 * los costos y gastos, negativos.
 */

export type MarcoContable = 'niif_pymes' | 'base_fiscal';
export type EdicionNiif = '2015' | '2025';

export interface FirmantesDelEstado {
  representante: string | null;
  contador: string | null;
  registroDelContador: string | null;
}

/** Lo que llevan todos los estados: el marco del ejercicio con su rótulo y los firmantes. */
export interface EncabezadoDeEstado {
  ejercicio: number;
  marco: MarcoContable;
  edicion: EdicionNiif | null;
  rotulo: string;
  firmantes: FirmantesDelEstado;
}

export interface ParDeImportes {
  actual: string;
  anterior: string;
}

export interface FilaComparativa extends ParDeImportes {
  clave: string;
  nombre: string;
}

export interface SeccionComparativa extends ParDeImportes {
  clave: string;
  nombre: string;
  filas: FilaComparativa[];
}

/** Un renglón de un estado, ya en el orden del servidor. Los títulos no llevan importes. */
export interface RenglonDeEstado {
  clave: string;
  nombre: string;
  tipo: 'titulo' | 'rubro' | 'total';
  actual: string | null;
  anterior: string | null;
}

export interface BalanceGeneral extends EncabezadoDeEstado {
  corte: string;
  corteAnterior: string;
  secciones: SeccionComparativa[];
  totalActivo: ParDeImportes;
  totalPasivo: ParDeImportes;
  totalPatrimonio: ParDeImportes;
  cuadra: boolean;
  /** Lo que hay que revisar junto a las cifras. */
  notas: string[];
  renglones: RenglonDeEstado[];
}

export interface EstadoDeResultados extends EncabezadoDeEstado {
  desde: string;
  hasta: string;
  desdeAnterior: string;
  hastaAnterior: string;
  secciones: SeccionComparativa[];
  utilidades: FilaComparativa[];
  notas: string[];
  renglones: RenglonDeEstado[];
}

export interface FlujoDeEfectivo extends EncabezadoDeEstado {
  desde: string;
  hasta: string;
  desdeAnterior: string;
  hastaAnterior: string;
  operacion: SeccionComparativa;
  inversion: SeccionComparativa;
  financiamiento: SeccionComparativa;
  sinClasificar: ParDeImportes;
  variacionDelEfectivo: ParDeImportes;
  efectivoAlInicio: ParDeImportes;
  efectivoAlFinal: ParDeImportes;
  notas: string[];
  cuadra: boolean;
  renglones: RenglonDeEstado[];
}

export interface FilaDeCambiosEnElPatrimonio {
  clave: string;
  nombre: string;
  inicial: string;
  variacion: string;
  final: string;
}

export interface CambiosEnElPatrimonio extends EncabezadoDeEstado {
  desde: string;
  hasta: string;
  filas: FilaDeCambiosEnElPatrimonio[];
  total: { inicial: string; variacion: string; final: string };
  notas: string[];
}

export interface LineaDeInventario {
  cuentaId: string | null;
  codigo: string | null;
  nombre: string;
  rubro: string | null;
  importe: string;
}

export interface GrupoDeInventario {
  clave: 'activo' | 'pasivo' | 'patrimonio';
  nombre: string;
  lineas: LineaDeInventario[];
  total: string;
}

export interface Inventario {
  fecha: string;
  grupos: GrupoDeInventario[];
  cuadra: boolean;
}

export interface LibroDeInventarios extends EncabezadoDeEstado {
  fechaDeInicio: string | null;
  inventarioInicial: Inventario | null;
  balanceDetallado: Inventario;
}

const RUTA = '/contabilidad/reportes';

/** Los estados financieros: solo lectura. */
export class ApiEstados {
  constructor(private readonly http: ClienteHttp) {}

  balanceGeneral(corte: string) {
    return this.http.obtener<BalanceGeneral>(`${RUTA}/balance-general`, { corte });
  }

  estadoDeResultados(desde: string, hasta: string) {
    return this.http.obtener<EstadoDeResultados>(`${RUTA}/estado-de-resultados`, { desde, hasta });
  }

  flujoDeEfectivo(desde: string, hasta: string) {
    return this.http.obtener<FlujoDeEfectivo>(`${RUTA}/flujo-de-efectivo`, { desde, hasta });
  }

  cambiosEnElPatrimonio(ejercicio: number) {
    return this.http.obtener<CambiosEnElPatrimonio>(`${RUTA}/cambios-en-el-patrimonio`, { ejercicio });
  }

  libroDeInventarios(ejercicio: number) {
    return this.http.obtener<LibroDeInventarios>(`${RUTA}/libro-de-inventarios`, { ejercicio });
  }
}

export const apiEstados = new ApiEstados(clienteHttp);
