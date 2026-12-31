import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DteEmitido, DteEmitidoId } from '../../dominio/bandeja/dte-emitido.js';
import type { EstadoDeDte } from '../../dominio/bandeja/estado-de-dte.js';
import type { LoteDeDte } from '../../dominio/bandeja/lote-de-dte.js';
import type { TipoDeLinea } from '../../dominio/calculo-de-lineas.js';
import type { TipoDeDocumento, TipoDte } from '../../dominio/tipos-de-documento.js';

/** Los filtros de la lista de la bandeja; todos opcionales. */
export interface FiltroDeLaBandeja {
  estado?: EstadoDeDte;
  /** Fecha de emisión desde (incluida). */
  desde?: string;
  /** Fecha de emisión hasta (incluida). */
  hasta?: string;
  /** Parte del NIT o del nombre del receptor, de la serie o del número. */
  busqueda?: string;
  tipoDte?: TipoDte;
  loteId?: string;
  /** Solo los anulados (o solo los vigentes) en la SAT. */
  estadoSat?: 'vigente' | 'anulado';
}

export interface PaginacionDeLaBandeja {
  pagina: number;
  limite: number;
}

export interface PaginaDeFilasDeLaBandeja {
  filas: DteEmitido[];
  total: number;
}

/** Un concepto de ingreso activo que se ofrece como propuesta. */
export interface ConceptoProponible {
  id: string;
  tipo: TipoDeLinea;
}

/** Un cliente de la cuenta que se ofrece como el del DTE. */
export interface ClientePorNit {
  id: string;
  activo: boolean;
}

/** Consultas de la bandeja que no cargan una fila entera. RLS limita todo a la empresa (o cuenta) de la transacción. */
export interface ConsultasDeLaBandeja {
  /** De la fecha de emisión más reciente a la más antigua. */
  listar(filtro: FiltroDeLaBandeja, paginacion: PaginacionDeLaBandeja): Promise<PaginaDeFilasDeLaBandeja>;
  /** El concepto activo de la última línea registrada del cliente en la empresa; `null` si no hay. */
  ultimoConceptoDelCliente(clienteId: string): Promise<ConceptoProponible | null>;
  /** El primer concepto activo que no es de sistema, por nombre; `null` si no hay. */
  primerConceptoActivo(): Promise<ConceptoProponible | null>;
  /** La familia del documento (la factura que corrige una nota); `null` si no existe. */
  tipoDelDocumento(documentoId: string): Promise<TipoDeDocumento | null>;
  /** La localidad de la empresa con ese código de establecimiento de la SAT. */
  localidadPorEstablecimiento(codigo: number): Promise<string | null>;
  /** NIT (normalizado) → cliente de la cuenta. */
  clientesPorNit(nits: readonly string[]): Promise<Map<string, ClientePorNit>>;
}

/** Responde solo sí o no (la función `autorizacion_registrada_fuera` de la base): nunca dice en qué empresa. */
export interface AutorizacionesRegistradasFuera {
  /** `true` si otra empresa de la misma cuenta tiene un documento que ocupa esa autorización FEL. */
  estaRegistrada(autorizacionFel: string): Promise<boolean>;
}

/** Lo que Factura electrónica sabe de las facturas que ya se sustituyeron. */
export interface FacturasSustituidas {
  /** Autorización de la rechazada → «serie-número» de la que la sustituyó. */
  entre(operador: Operador, autorizaciones: string[]): Promise<ReadonlyMap<string, string>>;
}

/** La factura que la SAT rechazó deja su lugar a la sustituta, en el mismo documento del libro. */
export interface SustitucionEnLaBandeja {
  documentoId: string;
  autorizacionAnterior: string | null;
  autorizacionNueva: string;
  /** Serie y número de la sustituta, para el motivo del descarte. */
  sustituta: string;
  por: string;
}

/** Lo que la bandeja sabe de la fila de un documento recién registrado, anulado o eliminado. */
export interface EnlaceConLaBandeja {
  /** Si hay una fila con esa autorización, la pasa a `registrado` con su documento (aunque estuviera descartada). */
  enlazar(autorizacionFel: string, documentoId: string): Promise<void>;
  /**
   * Descarta la fila de la rechazada (libera el documento) y enlaza la de la sustituta si ya está.
   * @returns cómo estaba la fila que se descartó, o `null` si la rechazada nunca llegó a la bandeja.
   */
  sustituir(cambio: SustitucionEnLaBandeja): Promise<DteEmitido | null>;
  /** La fila enlazada con el documento vuelve a `pendiente`, sin documento. Ninguna, ningún cambio. */
  soltar(documentoId: string): Promise<void>;
  /** Los borradores de la bandeja que tienen a ese documento como factura afectada la sueltan (se borrará). */
  soltarFacturaAfectada(documentoId: string): Promise<void>;
}

/** Guarda y recupera las filas de la bandeja de DTE emitidos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioDeDteEmitidos {
  buscar(id: DteEmitidoId): Promise<DteEmitido | null>;
  /** Las filas con esos ids, en el orden de su fecha de emisión; las que no existen no aparecen. */
  buscarVarias(ids: readonly string[]): Promise<DteEmitido[]>;
  /** Como `buscar`, pero la fila queda bloqueada hasta el fin de la transacción. */
  bloquear(id: DteEmitidoId): Promise<DteEmitido | null>;
  buscarPorAutorizacion(autorizacionFel: string, bloquear?: boolean): Promise<DteEmitido | null>;
  buscarPorDocumento(documentoId: string, bloquear?: boolean): Promise<DteEmitido | null>;
  agregar(dte: DteEmitido): Promise<void>;
  /** Guarda el estado y el borrador; los datos de la SAT no se tocan aquí. */
  guardar(dte: DteEmitido): Promise<void>;
  /** Quita la factura afectada de los borradores que apuntan a ese documento. */
  quitarFacturaAfectada(documentoId: string): Promise<void>;
}

/** Guarda y recupera los lotes de DTE subidos. */
export interface RepositorioDeLotesDeDte {
  agregar(lote: LoteDeDte): Promise<void>;
  buscar(id: string): Promise<LoteDeDte | null>;
  /** El lote más reciente de la empresa con esa huella, para avisar que el archivo ya se subió. */
  buscarPorSha256(sha256: string): Promise<LoteDeDte | null>;
}

/** Lo que la importación de la SAT lee de la configuración, con el valor que rige para la empresa. */
export interface ConfiguracionDeLaImportacion {
  /** `core.regional.zona_horaria`. */
  zonaHoraria: string;
  /** `core.regional.decimales_montos` (2 a 4). */
  decimales: number;
}

export interface LectorDeConfiguracionDeImportacion {
  paraEmpresa(contexto: ContextoEmpresa): Promise<ConfiguracionDeLaImportacion>;
}

/** Las consultas en lote que necesita cargar un archivo; RLS limita todo a la empresa (o cuenta) de la transacción. */
export interface ConsultasParaImportar {
  /** Autorización → documento de la empresa que ocupa esa autorización (vigente o anulado en la SAT). */
  documentosQueOcupan(autorizaciones: readonly string[]): Promise<Map<string, string>>;
  /** Autorización de una rechazada que el Libro ya sustituyó en otro mes → «serie-número» de la sustituta. */
  sustituidasEnElLibro(autorizaciones: readonly string[]): Promise<Map<string, string>>;
  /** Las autorizaciones ocupadas en otra empresa de la misma cuenta (solo sí o no; nunca dice en cuál). */
  registradasEnOtraEmpresa(autorizaciones: readonly string[]): Promise<Set<string>>;
  /** NIT (normalizado) → cliente de la cuenta. */
  clientesPorNit(nits: readonly string[]): Promise<Map<string, ClientePorNit>>;
}

/** Las escrituras en lote de la bandeja al cargar un archivo. */
export interface RepositorioParaImportar {
  /** Las filas de la empresa con esas autorizaciones, bloqueadas hasta el fin de la transacción. */
  existentes(autorizaciones: readonly string[]): Promise<Map<string, DteEmitido>>;
  agregarVarias(filas: readonly DteEmitido[]): Promise<void>;
  /** Guarda los datos de la SAT y el último lote de la fila; el estado y el borrador no se tocan. */
  actualizarDatosDeLaSat(fila: DteEmitido): Promise<void>;
  /** Solo cambia el último lote de las filas que el archivo trajo sin cambios. */
  moverALote(ids: readonly string[], loteId: string): Promise<void>;
}

/** Lo que el usuario confirma para crear el cliente de un NIT nuevo; mismos límites que el formulario de Terceros. */
export type ClienteNuevoPedido =
  | { tipoDePersona: 'individual'; nombres: string; apellidos: string | null }
  | { tipoDePersona: 'juridica'; razonSocial: string };

/** Lo confirmado de los clientes nuevos: la clave es el NIT del receptor tal como viene en la fila. */
export type ClientesNuevosPorNit = Readonly<Record<string, ClienteNuevoPedido>>;

export interface PedidoDeClienteNuevo {
  nit: string;
  pedido: ClienteNuevoPedido;
  /** El usuario tiene `clientes.crear`: el mediador no lleva permisos. */
  puedeCrearClientes: boolean;
}

/** Terceros crea el cliente del DTE sin duplicar el NIT (orden `terceros.crear_cliente_desde_dte`). */
export interface CreadorDeClientes {
  /** @returns el id del cliente nuevo o existente. */
  crear(operador: Operador, pedido: PedidoDeClienteNuevo): Promise<string | null>;
}
