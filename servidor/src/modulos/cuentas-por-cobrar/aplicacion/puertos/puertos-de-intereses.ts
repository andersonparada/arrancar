import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { Reduccion } from '../../dominio/intereses/calculo-de-interes.js';
import type { Pacto, UsoDelCliente } from '../../dominio/intereses/pacto.js';
import type { TasaDeReferencia } from '../../dominio/intereses/tasa.js';

export interface Activacion {
  encendido: boolean;
  motivo: string;
  versionDelAviso: string | null;
  registradaEn: Date;
}

export interface PactoGuardado extends Pacto {
  clienteNombre: string;
  usoDelCliente: UsoDelCliente;
  justificacionDelUso: string;
  motivoDeLaTasa: string | null;
  promedioDeReferencia: number;
}

export interface PactoPorGuardar {
  clienteId: string;
  tasaAnual: number;
  diasDeGracia: number;
  desde: string;
  usoDelCliente: UsoDelCliente;
  justificacionDelUso: string;
  motivoDeLaTasa: string | null;
  archivoId: string;
  referencia: TasaDeReferencia;
}

/** Un cargo que es capital (nunca un documento de interés), con lo que lo ha bajado. */
export interface CargoCapital {
  id: string;
  clienteId: string;
  clienteNombre: string;
  documento: string;
  tipo: string;
  /** La fecha de la venta que lo originó: la de los comprobantes que reemplazó, si regularizó alguno. */
  emision: string;
  vencimiento: string;
  capitalCentavos: number;
  deControl: boolean;
  reducciones: Reduccion[];
}

/** Lo cobrado con documento (en pie) o condonado de un cargo. */
export interface Liquidacion {
  cargoId: string;
  tipo: 'documentado' | 'condonado';
  documentoDeInteresId: string | null;
  importeCentavos: number;
  registradaEn: Date;
}

export interface LiquidacionPorGuardar {
  clienteId: string;
  cargoId: string;
  tipo: 'documentado' | 'condonado';
  documentoDeInteresId: string | null;
  importeCentavos: number;
  desde: string;
  hasta: string;
  capitalCentavos: number;
  dias: number;
  tasaAnual: number;
  motivo: string | null;
}

/** Un documento de la cartera que puede cobrar interés: en pie, sin usar y que todavía no lo cobra. */
export interface DocumentoParaLigar {
  id: string;
  clienteId: string;
  documento: string;
  tipo: string;
  fechaEmision: string;
  totalCentavos: number;
  documentoAfectadoId: string | null;
}

export interface CobroConInteres {
  clienteId: string;
  fecha: string;
  registradoEn: Date;
  cargoIds: string[];
}

export interface RepositorioDeActivaciones {
  ultima(): Promise<Activacion | null>;
  registrar(activacion: Omit<Activacion, 'registradaEn'>): Promise<void>;
}

export interface RepositorioDePactos {
  /** Los pactos de la empresa o de un cliente, los más nuevos primero. */
  listar(clienteId?: string): Promise<PactoGuardado[]>;
  obtener(id: string): Promise<(PactoGuardado & { archivoId: string }) | null>;
  guardar(pacto: PactoPorGuardar): Promise<string>;
  cerrar(id: string, hasta: string): Promise<void>;
  /** El cliente de la cuenta y si es trabajador; `null` si no existe. */
  cliente(clienteId: string): Promise<{ nombre: string; esTrabajador: boolean } | null>;
  /** Si el archivo es de esta empresa y se subió como pacto de interés. */
  existeElArchivo(archivoId: string, recurso: string): Promise<boolean>;
}

export interface RepositorioDeIntereses {
  /** Los cargos de capital de un cliente (o de todos), sin los de trabajadores. */
  cargos(clienteId?: string): Promise<CargoCapital[]>;
  liquidaciones(cargoIds: readonly string[]): Promise<Liquidacion[]>;
  documentosParaLigar(clienteId: string): Promise<DocumentoParaLigar[]>;
  /** Bloquea los cargos hasta el fin de la transacción: dos personas no cobran el mismo interés. */
  bloquear(cargoIds: readonly string[]): Promise<void>;
  registrar(liquidaciones: readonly LiquidacionPorGuardar[]): Promise<void>;
  cobro(cobroId: string): Promise<CobroConInteres | null>;
  /** Lo que en esa fecha faltaba pagar de esos documentos de interés, en centavos. */
  saldoDeDocumentos(ids: readonly string[], fecha: string): Promise<number>;
}

/** Lo que la configuración dice de los intereses. */
export interface ConfiguracionDeIntereses {
  /** `null` mientras la instalación no registre el promedio, su fuente y su fecha. */
  referencia(contexto: ContextoEmpresa): Promise<TasaDeReferencia | null>;
  diasDeGracia(contexto: ContextoEmpresa): Promise<number>;
}

/** Si las ventas de la empresa llevan IVA dentro (régimen general) o no (pequeño contribuyente y sin inscripción). */
export interface RegimenDeIntereses {
  de(empresaId: string, fecha: string): Promise<{ conIva: boolean; pequeno: boolean }>;
}
