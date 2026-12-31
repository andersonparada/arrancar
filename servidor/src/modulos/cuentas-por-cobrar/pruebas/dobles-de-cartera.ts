import type {
  AnulacionDeDocumento,
  DatosDelLibro,
  DocumentoNuevo,
  FacturaAnterior,
  FuncionesDeLaCartera,
  MovimientosDeDocumentos,
  PlazoPorOmision,
  RepositorioDeDocumentos,
  SaldosDeClientes,
} from '../aplicacion/puertos/puertos-de-documentos.js';
import type { CondicionesDeClientes } from '../aplicacion/puertos/puertos-de-condiciones.js';
import type {
  ConsultasDeDocumentos,
  FilaDeDocumento,
  FiltroDeDocumentos,
} from '../aplicacion/puertos/puertos-de-consultas.js';
import type { ContrasenaDelCliente } from '../dominio/contrasena-del-cliente.js';
import {
  SIN_CONDICIONES,
  type CambioDeCondiciones,
  type CondicionesDeCredito,
} from '../dominio/condiciones-de-credito.js';
import type { DocumentoPorCobrar } from '../dominio/documento-por-cobrar.js';

export class DocumentosEnMemoria implements RepositorioDeDocumentos {
  lista: DocumentoPorCobrar[] = [];
  anulados: Array<{ id: string } & AnulacionDeDocumento> = [];

  async agregar(nuevo: DocumentoNuevo): Promise<DocumentoPorCobrar> {
    const { heredaVencimiento: _hereda, ...datos } = nuevo;
    const documento: DocumentoPorCobrar = {
      ...datos,
      id: nuevo.id ?? crypto.randomUUID(),
      origen: nuevo.origen ?? 'libro_de_ventas',
      ingresadoEl: nuevo.ingresadoEl ?? null,
      contrasenaDelCliente: null,
      fechaDeContrasena: null,
      fechaProbableDePago: null,
      estado: 'vigente',
    };
    this.lista.push(documento);
    return documento;
  }

  async buscarPorDocumentoDeLibro(documentoId: string): Promise<DocumentoPorCobrar | null> {
    return this.lista.find((documento) => documento.documentoId === documentoId) ?? null;
  }

  async buscarTodosPorDocumentoDeLibro(documentoId: string): Promise<DocumentoPorCobrar[]> {
    return this.lista.filter((documento) => documento.documentoId === documentoId);
  }

  async buscarPorId(id: string): Promise<DocumentoPorCobrar | null> {
    return this.lista.find((documento) => documento.id === id) ?? null;
  }

  async buscarVarios(ids: readonly string[]): Promise<DocumentoPorCobrar[]> {
    return this.lista.filter((documento) => ids.includes(documento.id));
  }

  async buscarSaldoInicialDeLaFactura({
    clienteId,
    serie,
    numero,
  }: FacturaAnterior): Promise<DocumentoPorCobrar | null> {
    return (
      this.lista.find(
        (documento) =>
          documento.origen === 'saldo_inicial' &&
          documento.clienteId === clienteId &&
          documento.serie === serie &&
          documento.numero === numero,
      ) ?? null
    );
  }

  async renumerarDelLibro(documentoId: string, numeracion: { serie: string; numero: string }): Promise<void> {
    for (const documento of await this.buscarTodosPorDocumentoDeLibro(documentoId))
      Object.assign(documento, numeracion);
  }

  async cambiarVencimiento(id: string, vencimiento: string): Promise<void> {
    this.cambiar(id, { vencimiento });
  }

  async guardarContrasena(ids: readonly string[], contrasena: ContrasenaDelCliente): Promise<void> {
    for (const id of ids) {
      this.cambiar(id, {
        contrasenaDelCliente: contrasena.numero,
        fechaDeContrasena: contrasena.fecha,
        fechaProbableDePago: contrasena.fechaProbableDePago,
      });
    }
  }

  async anular(id: string, anulacion: AnulacionDeDocumento): Promise<void> {
    this.anulados.push({ id, ...anulacion });
    this.cambiar(id, { estado: 'anulado' });
  }

  /** Un documento que ya estaba (un saldo inicial o una factura), para las pruebas. */
  sembrar(cambios: Partial<DocumentoPorCobrar>): DocumentoPorCobrar {
    const documento: DocumentoPorCobrar = {
      id: crypto.randomUUID(),
      origen: 'libro_de_ventas',
      ingresadoEl: null,
      documentoId: crypto.randomUUID(),
      clase: 'cargo',
      tipo: 'factura',
      clienteId: crypto.randomUUID(),
      serie: 'A',
      numero: '1',
      documentoAfectadoId: null,
      fechaEmision: '2026-03-10',
      vencimiento: '2026-04-10',
      totalCentavos: 11200,
      contrasenaDelCliente: null,
      fechaDeContrasena: null,
      fechaProbableDePago: null,
      estado: 'vigente',
      ...cambios,
    };
    this.lista.push(documento);
    return documento;
  }

  private cambiar(id: string, cambios: Partial<DocumentoPorCobrar>): void {
    this.lista = this.lista.map((documento) => (documento.id === id ? { ...documento, ...cambios } : documento));
  }
}

export class DatosDelLibroEnMemoria implements DatosDelLibro {
  async serieYNumero(): Promise<{ serie: string | null; numero: string }> {
    return { serie: 'FACE', numero: '77' };
  }
}

export class FuncionesEnMemoria implements FuncionesDeLaCartera {
  constructor(public encendida = true) {}

  async carteraEncendida(): Promise<boolean> {
    return this.encendida;
  }
}

export class CondicionesEnMemoria implements CondicionesDeClientes {
  guardadas = new Map<string, CondicionesDeCredito>();
  clientes = new Set<string>();

  async de(clienteId: string): Promise<CondicionesDeCredito> {
    return this.guardadas.get(clienteId) ?? SIN_CONDICIONES;
  }

  async existeElCliente(clienteId: string): Promise<boolean> {
    return this.clientes.has(clienteId) || this.guardadas.has(clienteId);
  }

  async guardar(clienteId: string, cambio: CambioDeCondiciones): Promise<void> {
    this.guardadas.set(clienteId, { ...(await this.de(clienteId)), ...cambio });
  }
}

export class SaldosEnMemoria implements SaldosDeClientes {
  constructor(public saldo = 0) {}

  async saldoCentavos(): Promise<number> {
    return this.saldo;
  }
}

export class PlazoFijo implements PlazoPorOmision {
  constructor(private readonly mesesFijos: number) {}

  async meses(): Promise<number> {
    return this.mesesFijos;
  }
}

export class MovimientosEnMemoria implements MovimientosDeDocumentos {
  conMovimientos = new Set<string>();
  soltados: string[] = [];

  async tieneMovimientosVigentes({ id }: { id: string }): Promise<boolean> {
    return this.conMovimientos.has(id);
  }

  async soltarAplicacionesDelAbono(abonoId: string): Promise<number> {
    this.soltados.push(abonoId);
    return 1;
  }

  async movimientosDelCargo(): Promise<string[]> {
    return ['recibo RC-000002'];
  }
}

export class ConsultasEnMemoria implements ConsultasDeDocumentos {
  /** Ids de los cargos que ya no tienen saldo. */
  saldados = new Set<string>();
  /** El saldo que se quiere para un documento, si no es su total. */
  saldos = new Map<string, number>();

  constructor(private readonly documentos: DocumentosEnMemoria) {}

  async buscar(id: string): Promise<FilaDeDocumento | null> {
    const documento = await this.documentos.buscarPorId(id);
    if (!documento) return null;
    const saldoCentavos = this.saldos.get(id) ?? (this.saldados.has(id) ? 0 : documento.totalCentavos);
    return { documento, clienteNombre: 'Cliente de prueba', aplicadoCentavos: 0, saldoCentavos };
  }

  async saldosInicialesConSaldo(): Promise<FilaDeDocumento[]> {
    return [];
  }

  async origenDeLoDevuelto(): Promise<null> {
    return null;
  }

  cobradoDespuesDelMes = async (): Promise<boolean> => false;

  async cargosVigentesDelDocumento(documentoId: string): Promise<FilaDeDocumento[]> {
    const cargos = this.documentos.lista.filter(
      (d) => d.documentoId === documentoId && d.clase === 'cargo' && d.estado === 'vigente',
    );
    return Promise.all(cargos.map(async ({ id }) => (await this.buscar(id))!));
  }

  async listar(filtro: FiltroDeDocumentos): Promise<{ filas: FilaDeDocumento[]; total: number }> {
    const filas: FilaDeDocumento[] = [];
    for (const documento of this.documentos.lista) {
      const fila = await this.buscar(documento.id);
      if (fila && (!filtro.clienteId || documento.clienteId === filtro.clienteId)) filas.push(fila);
    }
    return { filas, total: filas.length };
  }
}
