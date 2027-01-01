import type { DocumentoPagadoConLoGuardado } from '../../../core/contratos/planilla-dinero-guardado.contratos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { SalidaDeValores } from '../../dominio/salidas/salida-de-valores.js';

/** La clave con que se reenvía la misma salida sin duplicarla, y con qué contenido. */
export interface HuellaDeSalida {
  claveDeIdempotencia: string | null;
  hashDelContenido: string | null;
}

export interface AnulacionDeSalidaDeValores {
  fecha: string;
  anuladoPor: string;
  motivo: string;
}

/** Cada método corre en la transacción en curso. */
export interface RepositorioDeSalidasDeValores {
  agregar(salida: SalidaDeValores & HuellaDeSalida): Promise<void>;
  /** La salida con la fila bloqueada; `null` si no existe en la empresa. */
  bloquear(id: string): Promise<SalidaDeValores | null>;
  marcarAnulada(id: string, anulacion: AnulacionDeSalidaDeValores): Promise<void>;
  /** La vigente que paga ese pago o anticipo, con la fila bloqueada. */
  hayVigenteDePlanilla(documento: DocumentoPagadoConLoGuardado): Promise<boolean>;
  bloquearVigenteDePlanilla(documento: DocumentoPagadoConLoGuardado): Promise<SalidaDeValores | null>;
  /** La vigente de ese pago de Cuentas por pagar, con la fila bloqueada. */
  bloquearVigenteDeProveedor(pagoDeProveedorId: string): Promise<SalidaDeValores | null>;
  /** La vigente que pagó esa compra, con la fila bloqueada. */
  bloquearVigenteDeCompra(pagoDeCompraId: string): Promise<SalidaDeValores | null>;
  /** La fecha de la última anulación, posterior a `fecha`, de lo que salió por esos pagos de Planilla; o `null`. */
  anuladaDespuesDe(pagosDePlanillaIds: readonly string[], fecha: string): Promise<string | null>;
  /** El dinero salió, pero a otra persona: la salida queda, ligada al anticipo correcto. */
  ligarAlAnticipo(id: string, anticipo: { anticipoDePlanillaId: string; entregadoA: string }): Promise<void>;
  porClave(clave: string): Promise<{ id: string; hashDelContenido: string | null } | null>;
  /** La salida vigente al banco con esa boleta en esa cuenta, comparadas sin espacios ni signos. */
  conLaBoleta(cuenta: string, boleta: string): Promise<{ anioDeNumero: number; numero: number } | null>;
}

/** Una salida con lo que se calcula al leerla. */
export interface FilaDeSalida {
  salida: SalidaDeValores;
  conceptoNombre: string | null;
  registradaPor: string | null;
  anulacion: { fecha: string; motivo: string } | null;
  /** El día en que se entregó el pago de Planilla, si no es la fecha de la salida. */
  entregadoEl?: string | null;
}

export interface ConsultasDeSalidasDeValores {
  listar(paginacion: { pagina: number; limite: number }): Promise<{ filas: FilaDeSalida[]; total: number }>;
  buscar(id: string): Promise<FilaDeSalida | null>;
}

export interface NumeradorDeSalidas {
  siguiente(fecha: string): Promise<{ numero: number; anio: number }>;
}

/** Lo que las salidas necesitan saber de los conteos. */
export interface ConteosDelDinero {
  /** La fecha del último conteo; nula si nunca se ha contado. */
  fechaDelUltimo(): Promise<string | null>;
}

export interface BancosDeLaCuenta {
  estaActivo(operador: Operador): Promise<boolean>;
}

/** El concepto con que se anota un gasto; `null` si no existe en la empresa. */
export interface ConceptosDeGasto {
  buscar(conceptoId: string): Promise<{ nombre: string; admiteGastos: boolean } | null>;
  /** Los activos de tipo gasto, por nombre. */
  listar(): Promise<Array<{ id: string; nombre: string }>>;
}
