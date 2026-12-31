import type { TipoDeDocumento } from '../dominio/tipos-de-documento.js';
import type {
  AutorizacionesRegistradasFuera,
  ClientePorNit,
  ConceptoProponible,
  ConsultasDeLaBandeja,
  ConsultasParaImportar,
  CreadorDeClientes,
  LectorDeConfiguracionDeImportacion,
  PedidoDeClienteNuevo,
  RepositorioDeDteEmitidos,
  RepositorioDeLotesDeDte,
  RepositorioParaImportar,
} from '../aplicacion/puertos/puertos-de-la-bandeja.js';
import type { DteEmitido, DteEmitidoId } from '../dominio/bandeja/dte-emitido.js';
import type { LoteDeDte } from '../dominio/bandeja/lote-de-dte.js';

/** La bandeja de DTE en memoria, sin seguridad por empresa ni bloqueos: lo justo para probar casos de uso. */
export class RepositorioDeDteEmitidosEnMemoria implements RepositorioDeDteEmitidos {
  readonly filas = new Map<string, DteEmitido>();
  readonly guardadas: string[] = [];

  async buscar(id: DteEmitidoId): Promise<DteEmitido | null> {
    return this.filas.get(id.valor) ?? null;
  }

  async bloquear(id: DteEmitidoId): Promise<DteEmitido | null> {
    return this.buscar(id);
  }

  async buscarVarias(ids: readonly string[]): Promise<DteEmitido[]> {
    return ids.flatMap((id) => this.filas.get(id) ?? []);
  }

  async buscarPorAutorizacion(autorizacionFel: string): Promise<DteEmitido | null> {
    return [...this.filas.values()].find((fila) => fila.instantanea().autorizacionFel === autorizacionFel) ?? null;
  }

  async buscarPorDocumento(documentoId: string): Promise<DteEmitido | null> {
    return [...this.filas.values()].find((fila) => fila.instantanea().documentoId === documentoId) ?? null;
  }

  async agregar(dte: DteEmitido): Promise<void> {
    this.filas.set(dte.id.valor, dte);
  }

  async guardar(dte: DteEmitido): Promise<void> {
    this.guardadas.push(dte.id.valor);
    this.filas.set(dte.id.valor, dte);
  }

  async quitarFacturaAfectada(documentoId: string): Promise<void> {
    for (const fila of this.filas.values()) {
      if (fila.instantanea().documentoAfectadoId === documentoId) fila.completar({ documentoAfectadoId: null });
    }
  }
}

export class RepositorioDeLotesEnMemoria implements RepositorioDeLotesDeDte {
  readonly lotes: LoteDeDte[] = [];

  async agregar(lote: LoteDeDte): Promise<void> {
    this.lotes.push(lote);
  }

  async buscar(id: string): Promise<LoteDeDte | null> {
    return this.lotes.find((lote) => lote.id === id) ?? null;
  }

  async buscarPorSha256(sha256: string): Promise<LoteDeDte | null> {
    return this.lotes.findLast((lote) => lote.sha256 === sha256) ?? null;
  }
}

/** La carga en lote sobre el mismo almacén de filas. */
export class RepositorioParaImportarEnMemoria implements RepositorioParaImportar {
  constructor(private readonly filas: RepositorioDeDteEmitidosEnMemoria) {}

  async existentes(autorizaciones: readonly string[]): Promise<Map<string, DteEmitido>> {
    const buscadas = new Set(autorizaciones);
    const encontradas = [...this.filas.filas.values()].filter((fila) =>
      buscadas.has(fila.instantanea().autorizacionFel),
    );
    return new Map(encontradas.map((fila) => [fila.instantanea().autorizacionFel, fila]));
  }

  async agregarVarias(filas: readonly DteEmitido[]): Promise<void> {
    for (const fila of filas) this.filas.filas.set(fila.id.valor, fila);
  }

  async actualizarDatosDeLaSat(fila: DteEmitido): Promise<void> {
    this.filas.filas.set(fila.id.valor, fila);
  }

  async moverALote(ids: readonly string[]): Promise<void> {
    void ids;
  }
}

export class ConsultasParaImportarEnMemoria implements ConsultasParaImportar {
  documentos = new Map<string, string>();
  fuera = new Set<string>();
  sustituidas = new Map<string, string>();
  clientes = new Map<string, ClientePorNit>();

  async documentosQueOcupan(): Promise<Map<string, string>> {
    return this.documentos;
  }

  async sustituidasEnElLibro(): Promise<Map<string, string>> {
    return this.sustituidas;
  }

  async registradasEnOtraEmpresa(): Promise<Set<string>> {
    return this.fuera;
  }

  async clientesPorNit(): Promise<Map<string, ClientePorNit>> {
    return this.clientes;
  }
}

export class AutorizacionesEnMemoria implements AutorizacionesRegistradasFuera {
  fuera = new Set<string>();

  async estaRegistrada(autorizacionFel: string): Promise<boolean> {
    return this.fuera.has(autorizacionFel);
  }
}

export class ConfiguracionDeImportacionEnMemoria implements LectorDeConfiguracionDeImportacion {
  async paraEmpresa() {
    return { zonaHoraria: 'America/Guatemala', decimales: 2 };
  }
}

/** Las consultas de la propuesta con lo que cada prueba les ponga. */
export class ConsultasDeLaBandejaEnMemoria implements ConsultasDeLaBandeja {
  clientes = new Map<string, ClientePorNit>();
  ultimoConcepto: ConceptoProponible | null = null;
  primerConcepto: ConceptoProponible | null = null;
  localidades = new Map<number, string>();

  async listar() {
    return { filas: [], total: 0 };
  }

  async ultimoConceptoDelCliente(): Promise<ConceptoProponible | null> {
    return this.ultimoConcepto;
  }

  async primerConceptoActivo(): Promise<ConceptoProponible | null> {
    return this.primerConcepto;
  }

  tiposDeDocumento = new Map<string, TipoDeDocumento>();

  async tipoDelDocumento(id: string): Promise<TipoDeDocumento | null> {
    return this.tiposDeDocumento.get(id) ?? null;
  }

  async localidadPorEstablecimiento(codigo: number): Promise<string | null> {
    return this.localidades.get(codigo) ?? null;
  }

  async clientesPorNit(): Promise<Map<string, ClientePorNit>> {
    return this.clientes;
  }
}

export class CreadorDeClientesEnMemoria implements CreadorDeClientes {
  readonly pedidos: PedidoDeClienteNuevo[] = [];
  clienteId: string | null = crypto.randomUUID();

  async crear(_operador: unknown, pedido: PedidoDeClienteNuevo): Promise<string | null> {
    this.pedidos.push(pedido);
    return this.clienteId;
  }
}
