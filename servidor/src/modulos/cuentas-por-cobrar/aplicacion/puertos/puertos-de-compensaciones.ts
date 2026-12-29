import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  CargoPorCompensar,
  PagoDeCompensacion,
  PagoDeCompensacionHecho,
} from '../../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import type {
  AvisoDelUmbral,
  RenglonDeCompensacion,
  TipoDeRespaldo,
} from '../../dominio/compensaciones/compensacion.js';

/** Lo que se guarda de una compensación nueva; nace vigente. */
export interface CompensacionNueva {
  id: string;
  terceroId: string;
  clienteId: string;
  proveedorId: string;
  cobroId: string;
  pagoId: string;
  contrasenaCreadaId: string | null;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  montoCentavos: number;
  referenciaDelAcuerdo: string;
  tipoDeRespaldo: TipoDeRespaldo;
  numeroDeRespaldo: string | null;
  fechaDeRespaldo: string | null;
  motivoDeLaFecha: string | null;
  observaciones: string | null;
  sinRetencionPorCobrarConfirmada: boolean;
  sinRetencionPorPagarConfirmada: boolean;
  claveDeIdempotencia: string;
  hashDelContenido: string;
  /** Lo que resultó del umbral de bancarización; nulo si no hubo aviso. */
  avisoDelUmbral: AvisoDelUmbral | null;
  /** Lo pagado al proveedor en el mes con esta compensación, antes de retenciones. */
  sumaDelMesCentavos: number | null;
}

export interface AnulacionDeCompensacion {
  fecha: string;
  anuladoPor: string;
  motivo: string;
  /** El acuerdo de ambas partes que deja sin efecto la compensación; nulo si fue un error de registro. */
  referenciaDeAnulacion: string | null;
}

/** Una compensación con los nombres que se muestran al leerla. */
export interface CompensacionLeida extends Omit<CompensacionNueva, 'claveDeIdempotencia' | 'hashDelContenido'> {
  nombre: string;
  nit: string | null;
  estado: 'vigente' | 'anulado';
  /** El día (de Guatemala) en que se anotó; puede no ser el de la compensación. */
  registradaEl: string;
  registradaPor: string | null;
  archivoId: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  referenciaDeAnulacion: string | null;
  anuladaPorErrorDeRegistro: boolean;
  anuladaPor: string | null;
}

export interface RenglonLeido extends RenglonDeCompensacion {
  autorizadoPorNombre: string | null;
}

export interface RepositorioDeCompensaciones {
  /** Deja a un solo registro a la vez con esa clave hasta terminar su transacción y devuelve la que ya la usó. */
  reservarClave(clave: string): Promise<{ id: string; hashDelContenido: string } | null>;
  agregar(compensacion: CompensacionNueva, renglones: readonly RenglonDeCompensacion[]): Promise<void>;
  /** Bloquea la fila hasta que termine la transacción; `false` si no existe en la empresa. */
  bloquear(id: string): Promise<boolean>;
  anular(id: string, anulacion: AnulacionDeCompensacion): Promise<void>;
  /** La base solo deja anotarlo una vez. */
  ponerArchivo(id: string, archivoId: string): Promise<void>;
}

export interface FiltroDeCompensaciones {
  clienteId?: string | undefined;
  estado?: 'vigente' | 'anulado' | undefined;
  desde?: string | undefined;
  hasta?: string | undefined;
}

export interface ConsultasDeCompensaciones {
  listar(
    filtro: FiltroDeCompensaciones,
    paginacion: { pagina: number; limite: number },
  ): Promise<{ filas: CompensacionLeida[]; total: number }>;
  buscar(id: string): Promise<CompensacionLeida | null>;
  renglones(id: string): Promise<RenglonLeido[]>;
}

/** Quién es cliente y proveedor a la vez. */
export interface PartesDeCompensacion {
  delCliente(clienteId: string): Promise<{ terceroId: string; nombre: string } | null>;
  terceroDelProveedor(proveedorId: string): Promise<string | null>;
  proveedorDelTercero(terceroId: string): Promise<string | null>;
}

export interface RetencionesSinDescontar {
  /** En centavos por documento de Libro de ventas. */
  porDocumento: ReadonlyMap<string, number>;
  /** Las de saldos iniciales no dicen de cuál son (solo un texto libre): todas juntas, en centavos. */
  deSaldosIniciales: number;
}

/** Lo que hay que saber de las retenciones antes de dar por cobrado sin dinero. */
export interface RetencionesPorCobrar {
  /** Informadas por el cliente y todavía sin descontar. */
  sinDescontar(operador: Operador, clienteId: string): Promise<RetencionesSinDescontar>;
  clienteRetiene(clienteId: string): Promise<boolean>;
  /** Los cargos que ya tienen alguna retención descontada. */
  cargosConRetencion(cargoIds: readonly string[]): Promise<Set<string>>;
}

/** Qué hace la empresa cuando una compensación llega al umbral de bancarización. */
export interface PoliticaDelUmbral {
  alLlegar(operador: Operador): Promise<AvisoDelUmbral>;
}

/** La mitad por pagar, que hace Cuentas por pagar. */
export interface PagosPorCompensacion {
  cargos(operador: Operador, proveedorId: string): Promise<CargoPorCompensar[]>;
  pagar(operador: Operador, pago: PagoDeCompensacion): Promise<PagoDeCompensacionHecho>;
  anular(
    operador: Operador,
    pago: { pagoId: string; contrasenaCreadaId: string | null; motivo: string },
  ): Promise<{ avisos: string[] }>;
}
