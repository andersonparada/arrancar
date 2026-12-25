import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { CargaInicial, EstadoDeLaCarga } from '../aplicacion/puertos/puertos-de-saldos-iniciales.js';
import type { AjusteDeSaldo, AjusteNuevo } from '../dominio/ajuste-de-saldo.js';
import type { Devolucion, DevolucionNueva } from '../dominio/devolucion.js';
import type { CobroConSaldo } from '../dominio/saldo-a-favor.js';
import type { RepositorioDeAjustes } from '../aplicacion/puertos/puertos-de-ajustes.js';
import type {
  ConsultasDeDevoluciones,
  DevolucionLeida,
  OrdenesDeDevolucionAlBanco,
  PagoDeDevolucion,
  RepositorioDeDevoluciones,
} from '../aplicacion/puertos/puertos-de-devoluciones.js';
import type {
  AnulacionConMotivo,
  AplicacionDeSaldo,
  AplicacionNuevaDeSaldo,
  Cruce,
  CruceNuevo,
  RepositorioDeCruces,
  SaldosDeCobros,
} from '../aplicacion/puertos/puertos-de-saldo-a-favor.js';

export class AjustesEnMemoria implements RepositorioDeAjustes {
  lista: AjusteDeSaldo[] = [];

  async agregar(nuevo: AjusteNuevo): Promise<AjusteDeSaldo> {
    const ajuste: AjusteDeSaldo = { ...nuevo, causa: 'diferencia_menor', estado: 'vigente' };
    this.lista.push(ajuste);
    return ajuste;
  }

  async buscar(id: string): Promise<AjusteDeSaldo | null> {
    return this.lista.find((ajuste) => ajuste.id === id) ?? null;
  }

  bloquear(id: string): Promise<AjusteDeSaldo | null> {
    return this.buscar(id);
  }

  async delDocumento(documentoId: string): Promise<AjusteDeSaldo[]> {
    return this.lista.filter((ajuste) => ajuste.documentoId === documentoId);
  }

  async vigentesDelCobro(cobroId: string): Promise<AjusteDeSaldo[]> {
    return this.lista.filter((ajuste) => ajuste.cobroId === cobroId && ajuste.estado === 'vigente');
  }

  async anular(id: string): Promise<void> {
    this.lista = this.lista.map((ajuste) => (ajuste.id === id ? { ...ajuste, estado: 'anulado' } : ajuste));
  }
}

export class SaldosDeCobrosEnMemoria implements SaldosDeCobros {
  cobros = new Map<string, CobroConSaldo>();
  aplicaciones: AplicacionDeSaldo[] = [];

  /** Un depósito vigente de Q112.00 con todo libre; la prueba cambia lo suyo. */
  sembrar(cambios: Partial<CobroConSaldo> = {}): CobroConSaldo {
    const cobro: CobroConSaldo = {
      id: crypto.randomUUID(),
      clienteId: crypto.randomUUID(),
      numeroImpreso: 'RC-000001',
      forma: 'deposito',
      medio: 'transferencia',
      estado: 'vigente',
      fecha: '2026-03-12',
      montoCentavos: 11200,
      movimientoId: crypto.randomUUID(),
      depositoDeEfectivoId: null,
      libreCentavos: 11200,
      esDeControl: false,
      enGrupo: false,
      creadoPor: crypto.randomUUID(),
      ...cambios,
    };
    this.cobros.set(cobro.id, cobro);
    return cobro;
  }

  async bloquear(cobroId: string): Promise<CobroConSaldo | null> {
    return this.cobros.get(cobroId) ?? null;
  }

  async conSaldoDelCliente(clienteId: string): Promise<CobroConSaldo[]> {
    return [...this.cobros.values()].filter((c) => c.clienteId === clienteId && c.libreCentavos > 0);
  }

  async cargosAplicados(cobroId: string): Promise<string[]> {
    return this.aplicaciones.filter((a) => a.vigente && a.cobroId === cobroId).map(({ cargoId }) => cargoId);
  }

  async agregarAplicaciones(nuevas: readonly AplicacionNuevaDeSaldo[]): Promise<void> {
    this.aplicaciones.push(...nuevas.map((nueva) => ({ ...nueva, id: crypto.randomUUID(), vigente: true })));
  }

  async buscarAplicacion(id: string): Promise<AplicacionDeSaldo | null> {
    return this.aplicaciones.find((a) => a.id === id) ?? null;
  }

  async aplicacionesDelCargo(cargoId: string): Promise<AplicacionDeSaldo[]> {
    return this.aplicaciones.filter((a) => a.vigente && a.cargoId === cargoId);
  }

  async bloquearCobrosDelDocumento(): Promise<void> {}

  async desactivarAplicacion(id: string): Promise<void> {
    this.aplicaciones = this.aplicaciones.map((a) => (a.id === id ? { ...a, vigente: false } : a));
  }
}

export class CrucesEnMemoria implements RepositorioDeCruces {
  lista: Cruce[] = [];

  async agregar(nuevo: CruceNuevo): Promise<Cruce> {
    const cruce: Cruce = { ...nuevo, id: crypto.randomUUID(), estado: 'vigente' };
    this.lista.push(cruce);
    return cruce;
  }

  async buscar(id: string): Promise<Cruce | null> {
    return this.lista.find((cruce) => cruce.id === id) ?? null;
  }

  async anular(id: string, _anulacion: AnulacionConMotivo): Promise<void> {
    this.lista = this.lista.map((cruce) => (cruce.id === id ? { ...cruce, estado: 'anulado' } : cruce));
  }
}

export class DevolucionesEnMemoria implements RepositorioDeDevoluciones, ConsultasDeDevoluciones {
  lista: Devolucion[] = [];

  async agregar(nueva: DevolucionNueva): Promise<void> {
    this.lista.push({ ...nueva, estado: 'vigente', registradaPorNombre: null, hojaArchivadaEn: null });
  }

  async bloquear(id: string): Promise<Devolucion | null> {
    return this.lista.find((devolucion) => devolucion.id === id) ?? null;
  }

  async anular(id: string): Promise<void> {
    this.lista = this.lista.map((d) => (d.id === id ? { ...d, estado: 'anulado' } : d));
  }

  async delMovimiento(movimientoId: string): Promise<Array<{ estado: Devolucion['estado'] }>> {
    return this.lista.filter((d) => d.movimientoId === movimientoId);
  }

  async tieneVigentesDelCobro(cobroId: string): Promise<boolean> {
    return this.lista.some((d) => d.estado === 'vigente' && d.origenes.some((o) => o.cobroId === cobroId));
  }

  /** Los cargos nacidos de cada devolución al rechazarse un cheque. */
  nacidos = new Map<string, string[]>();

  async cargosNacidos(id: string): Promise<string[]> {
    return this.nacidos.get(id) ?? [];
  }

  depositadosDespues = new Set<string>();

  async tieneReciboDepositadoDespues(id: string): Promise<boolean> {
    return this.depositadosDespues.has(id);
  }

  async buscar(id: string): Promise<DevolucionLeida | null> {
    const devolucion = await this.bloquear(id);
    if (!devolucion) return null;
    const detalle = devolucion.origenes.map((origen) => ({ ...origen, referencia: 'RC-000001' }));
    const propios = { detalle, motivoDeAnulacion: null, hojaArchivadaPorNombre: null };
    return { ...devolucion, clienteNombre: 'Cliente de prueba', ...propios };
  }

  async listar(): Promise<{ filas: DevolucionLeida[]; total: number }> {
    const filas: DevolucionLeida[] = [];
    for (const { id } of this.lista) filas.push((await this.buscar(id))!);
    return { filas, total: filas.length };
  }
}

export class BancoDeDevolucionesEnMemoria implements OrdenesDeDevolucionAlBanco {
  cheques: PagoDeDevolucion[] = [];
  notas: PagoDeDevolucion[] = [];
  anulados: string[] = [];

  async emitirCheque(_operador: Operador, pago: PagoDeDevolucion): Promise<{ movimientoId: string }> {
    this.cheques.push(pago);
    return { movimientoId: crypto.randomUUID() };
  }

  async registrarNota(_operador: Operador, pago: PagoDeDevolucion): Promise<{ movimientoId: string }> {
    this.notas.push(pago);
    return { movimientoId: crypto.randomUUID() };
  }

  async anular(_operador: Operador, { movimientoId, fecha }: { movimientoId: string; fecha: string }) {
    this.anulados.push(movimientoId);
    return { forma: 'con_inverso' as const, fecha };
  }

  async medios() {
    return { cuentas: [], chequeras: [] };
  }
}

/** La carga inicial de la empresa; sin fecha de inicio no hay límite de fechas. */
export class CargaInicialEnMemoria implements CargaInicial {
  fechaDeInicio: string | null = null;
  cerrada = false;

  async obtener(): Promise<EstadoDeLaCarga> {
    return { fechaDeInicio: this.fechaDeInicio, cerrada: this.cerrada };
  }
}
