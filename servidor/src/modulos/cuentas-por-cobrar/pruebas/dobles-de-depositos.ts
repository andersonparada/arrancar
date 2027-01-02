import { AjustesVigentesEnMemoria } from './dobles-de-conteos.js';
import { guardiaDePrueba } from '../aplicacion/funciones/dobles-de-funciones.soporte.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { DependenciasDeDepositar } from '../aplicacion/apoyo/depositos-de-efectivo/dependencias-de-depositos.js';
import type {
  AnulacionDeDepositoEnBancos,
  AnulacionDelDeposito,
  ConsultasDeDepositosDeEfectivo,
  DepositoDeEfectivoPorRegistrar,
  FilaDeDeposito,
  OrdenesDeDepositoAlBanco,
  ReciboDeUnDeposito,
  ReciboPendiente,
  RepositorioDeDepositosDeEfectivo,
} from '../aplicacion/puertos/puertos-de-depositos.js';
import type { DineroGuardado } from '../aplicacion/puertos/puerto-del-dinero-guardado.js';
import type { DepositoDeEfectivo, ReciboPorDepositar } from '../dominio/cobros/deposito-de-efectivo.js';

export const HOY_DEL_DEPOSITO = '2026-12-02';

/** Guarda recibos y depósitos en listas y los lee como la base los leería. */
export class DepositosEnMemoria implements RepositorioDeDepositosDeEfectivo, ConsultasDeDepositosDeEfectivo {
  recibos = new Map<string, ReciboPorDepositar>();
  depositos = new Map<string, DepositoDeEfectivo & { anulacion: AnulacionDelDeposito | null }>();
  private readonly anotados = new Map<string, Date>();

  sembrarRecibo(cambios: Partial<ReciboPorDepositar> = {}): ReciboPorDepositar {
    const recibo: ReciboPorDepositar = {
      id: crypto.randomUUID(),
      numeroImpreso: `RC-${String(this.recibos.size + 1).padStart(6, '0')}`,
      forma: 'directo',
      medio: 'efectivo',
      estado: 'vigente',
      fecha: '2026-12-01',
      montoCentavos: 10000,
      moneda: 'GTQ',
      depositoDeEfectivoId: null,
      ...cambios,
    };
    this.recibos.set(recibo.id, recibo);
    return recibo;
  }

  async bloquearRecibos(cobroIds: readonly string[]): Promise<ReciboPorDepositar[]> {
    return cobroIds.flatMap((id) => this.recibos.get(id) ?? []);
  }

  async agregar(deposito: Omit<DepositoDeEfectivo, 'cobroIds' | 'estado'>): Promise<void> {
    this.anotados.set(deposito.id, new Date());
    this.depositos.set(deposito.id, { ...deposito, estado: 'vigente', cobroIds: [], anulacion: null });
  }

  async ligarRecibos(depositoId: string, cobroIds: readonly string[]): Promise<number> {
    const pendientes = cobroIds
      .flatMap((id) => this.recibos.get(id) ?? [])
      .filter((r) => r.depositoDeEfectivoId === null);
    for (const recibo of pendientes) recibo.depositoDeEfectivoId = depositoId;
    this.depositos.get(depositoId)!.cobroIds = pendientes.map(({ id }) => id);
    return pendientes.length;
  }

  async bloquear(id: string): Promise<DepositoDeEfectivo | null> {
    return this.depositos.get(id) ?? null;
  }

  async anotadoEn(id: string): Promise<Date> {
    const anterior = this.depositos.get(id)!.reemplazaAId;
    return anterior ? this.anotadoEn(anterior) : this.anotados.get(id)!;
  }

  async soltarRecibos(depositoId: string): Promise<void> {
    for (const recibo of this.recibos.values()) {
      if (recibo.depositoDeEfectivoId === depositoId) recibo.depositoDeEfectivoId = null;
    }
    this.depositos.set(depositoId, { ...this.depositos.get(depositoId)!, cobroIds: [] });
  }

  async marcarAnulado(depositoId: string, anulacion: AnulacionDelDeposito): Promise<void> {
    const deposito = this.depositos.get(depositoId)!;
    deposito.estado = 'anulado';
    deposito.anulacion = anulacion;
  }

  async delMovimiento(movimientoId: string) {
    return [...this.depositos.values()].filter((d) => d.movimientoId === movimientoId);
  }

  async listar({ pagina, limite }: { pagina: number; limite: number }) {
    const todas = await Promise.all([...this.depositos.keys()].map((id) => this.buscar(id)));
    const filas = todas.filter((fila): fila is FilaDeDeposito => fila !== null);
    return { filas: filas.slice((pagina - 1) * limite, pagina * limite), total: filas.length };
  }

  async buscar(id: string): Promise<FilaDeDeposito | null> {
    const deposito = this.depositos.get(id);
    if (!deposito) return null;
    return { deposito, cuentaBancariaNombre: 'Cuenta de prueba', registradoPor: null, anulacion: deposito.anulacion };
  }

  async recibosDe(depositoId: string): Promise<ReciboDeUnDeposito[]> {
    return [...this.recibos.values()]
      .filter((r) => r.depositoDeEfectivoId === depositoId)
      .map((r) => ({
        cobroId: r.id,
        numeroImpreso: r.numeroImpreso,
        fecha: r.fecha,
        clienteNombre: 'Cliente',
        montoCentavos: r.montoCentavos,
      }));
  }

  async pendientes(): Promise<ReciboPendiente[]> {
    return [...this.recibos.values()]
      .filter((r) => r.estado === 'vigente' && r.depositoDeEfectivoId === null && r.medio === 'efectivo')
      .map((r) => ({
        cobroId: r.id,
        numeroImpreso: r.numeroImpreso,
        fecha: r.fecha,
        clienteNombre: 'Cliente',
        montoCentavos: r.montoCentavos,
        registradoPor: null,
      }));
  }
}

export class BancoDeDepositosEnMemoria implements OrdenesDeDepositoAlBanco {
  registrados: DepositoDeEfectivoPorRegistrar[] = [];
  anulados: AnulacionDeDepositoEnBancos[] = [];

  async registrar(_operador: Operador, deposito: DepositoDeEfectivoPorRegistrar): Promise<{ movimientoId: string }> {
    this.registrados.push(deposito);
    return { movimientoId: crypto.randomUUID() };
  }

  async anular(_operador: Operador, anulacion: AnulacionDeDepositoEnBancos) {
    this.anulados.push(anulacion);
    return { fecha: anulacion.fecha, forma: 'con_inverso' as const };
  }
}

/** El dinero guardado con las cifras que la prueba quiera; por omisión, de sobra para los recibos. */
export class DineroGuardadoEnMemoria implements DineroGuardado {
  saldo = 1_000_000;
  resto = 0;
  posteriores: number[] = [];

  saldosAl = async () => ({ efectivoCentavos: this.saldo, chequesCentavos: 0 });
  porConcepto = async () => [];
  menorSaldo = async () => this.saldo;
  seLlevaAl = async () => true;
  antesDelPrimerConteo = async () => false;
  ventasEnEfectivoPorDia = async () => [];
  restoAl = async () => this.resto;
  restosDeDepositosPosteriores = async () => this.posteriores;
}

/** Todo lo de un depósito de efectivo en memoria, con el reloj fijo en `HOY_DEL_DEPOSITO`. */
export class EscenarioDeDepositos {
  readonly depositos = new DepositosEnMemoria();
  readonly banco = new BancoDeDepositosEnMemoria();
  readonly auditoria = new AuditoriaEnMemoria();
  readonly publicador = new PublicadorEventosEnMemoria();
  readonly dinero = new DineroGuardadoEnMemoria();
  readonly ajustesDeConteo = new AjustesVigentesEnMemoria();

  dependencias(): DependenciasDeDepositar {
    return {
      guardia: guardiaDePrueba(),
      auditoria: this.auditoria,
      publicadorEventos: this.publicador,
      reloj: new RelojFijo(HOY_DEL_DEPOSITO),
      depositos: this.depositos,
      lecturas: this.depositos,
      banco: this.banco,
      dinero: this.dinero,
      ajustesDeConteo: this.ajustesDeConteo,
    };
  }
}
