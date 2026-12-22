import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { RetencionDelClienteParaDestino } from '../../core/contratos/libro-de-ventas.contratos.js';
import type {
  AplicacionLeida,
  AutorizacionesDeOperacion,
  AutorizacionPorConsumir,
  CobroDeUnMovimiento,
  ConfiguracionDeCobros,
  ConsultasDeCobros,
  EntornoDelCobro,
  FilaDeCobro,
  NuevaAplicacionDeCobro,
  NumeradorDeRecibos,
  NumeroDeRecibo,
  OrigenDeVentaDelCobro,
  RepositorioDeCobros,
  RetencionLeida,
  RetencionesDelLibro,
  RetencionPorInformar,
} from '../aplicacion/puertos/puertos-de-cobros.js';
import type { TratamientoDeAnticipos } from '../dominio/cobros/anticipos.js';
import type { Cobro, CobroNuevo } from '../dominio/cobros/cobro.js';
import type { RetencionPorAplicar } from '../dominio/cobros/lineas-del-cobro.js';
import { numeroImpresoDelRecibo } from '../dominio/cobros/numero-del-recibo.js';
import { etiquetaDe } from '../dominio/documento-por-cobrar.js';
export { BancoEnMemoria, NotasEnMemoria } from './dobles-de-bancos-del-cobro.js';
import type { DocumentosEnMemoria } from './dobles-de-cartera.js';

/** Guarda los cobros, sus aplicaciones y sus retenciones en listas, y los lee como la base los leería. */
export class CobrosEnMemoria implements RepositorioDeCobros, ConsultasDeCobros {
  cobros: Cobro[] = [];
  aplicaciones: Array<NuevaAplicacionDeCobro & { id: string; cobroId: string }> = [];
  retenciones: Array<RetencionPorAplicar & { id: string; cobroId: string }> = [];
  clientes = new Map<string, string>();

  constructor(private readonly documentos: DocumentosEnMemoria) {}

  async agregar(cobro: CobroNuevo): Promise<void> {
    this.cobros.push({ ...cobro, estado: 'vigente', depositoDeEfectivoId: null });
  }

  async agregarAplicaciones(cobro: Pick<Cobro, 'id'>, lineas: readonly NuevaAplicacionDeCobro[]): Promise<void> {
    for (const linea of lineas) this.aplicaciones.push({ ...linea, id: crypto.randomUUID(), cobroId: cobro.id });
  }

  async agregarRetenciones(cobro: Pick<Cobro, 'id'>, retenciones: readonly RetencionPorAplicar[]): Promise<void> {
    for (const retencion of retenciones)
      this.retenciones.push({ ...retencion, id: crypto.randomUUID(), cobroId: cobro.id });
  }

  async notaLigada(movimientoId: string): Promise<boolean> {
    return this.cobros.some((cobro) => cobro.forma === 'nota_ligada' && cobro.movimientoId === movimientoId);
  }

  async dteDeAnticipoUsado(autorizacionFel: string): Promise<boolean> {
    return this.cobros.some((cobro) => cobro.anticipo?.dte?.autorizacionFel === autorizacionFel);
  }

  async buscar(id: string): Promise<FilaDeCobro | null> {
    const cobro = this.cobros.find((candidato) => candidato.id === id);
    if (!cobro) return null;
    const aplicadoCentavos = this.aplicaciones
      .filter((linea) => linea.cobroId === id)
      .reduce((total, { montoCentavos }) => total + montoCentavos, 0);
    const retenidoCentavos = this.retenciones
      .filter((retencion) => retencion.cobroId === id)
      .reduce((total, { montoCentavos }) => total + montoCentavos, 0);
    return {
      cobro,
      clienteNombre: this.clientes.get(cobro.clienteId) ?? 'Cliente de prueba',
      registradoPor: null,
      aplicadoCentavos,
      retenidoCentavos,
      devueltoCentavos: 0,
      saldoAFavorCentavos: cobro.montoCentavos - aplicadoCentavos,
    };
  }

  async nombreDelCliente(clienteId: string): Promise<string | null> {
    return this.clientes.get(clienteId) ?? null;
  }

  async listar() {
    const filas = (await Promise.all(this.cobros.map(({ id }) => this.buscar(id)))).filter((fila) => fila !== null);
    return { filas, total: filas.length };
  }

  async aplicacionesDe(cobroId: string): Promise<AplicacionLeida[]> {
    return this.aplicaciones
      .filter((linea) => linea.cobroId === cobroId)
      .map((linea) => ({ ...this.leida(linea.cargoId), id: linea.id, montoCentavos: linea.montoCentavos }));
  }

  async retencionesDe(cobroId: string): Promise<RetencionLeida[]> {
    return this.retenciones
      .filter((retencion) => retencion.cobroId === cobroId)
      .map((retencion) => ({
        ...this.leida(retencion.cargoId),
        id: retencion.id,
        montoCentavos: retencion.montoCentavos,
        retencionRecibidaId: retencion.retencionId,
      }));
  }

  async ajustesDe(): Promise<never[]> {
    return [];
  }

  async directosDelRango({ desde, hasta }: { desde: string; hasta: string }): Promise<FilaDeCobro[]> {
    const filas = (await this.listar()).filas;
    return filas.filter(({ cobro }) => cobro.forma === 'directo' && cobro.fecha >= desde && cobro.fecha <= hasta);
  }

  async valoresPorDepositarAl(hasta: string): Promise<number> {
    const sinCaja = (cobro: Cobro) => cobro.forma === 'directo' && cobro.estado === 'vigente' && cobro.fecha <= hasta;
    return this.cobros
      .filter((cobro) => sinCaja(cobro) && ['efectivo', 'cheque'].includes(cobro.medio ?? ''))
      .reduce((suma, cobro) => suma + cobro.montoCentavos, 0);
  }

  origenDeVentaDe = async (): Promise<Map<string, OrigenDeVentaDelCobro>> => new Map();

  async delMovimiento(movimientoId: string): Promise<CobroDeUnMovimiento[]> {
    return this.cobros
      .filter((cobro) => cobro.movimientoId === movimientoId)
      .map(({ id, numeroImpreso, estado }) => ({ id, numeroImpreso, estado }));
  }

  async anticiposDeServicioVencidos(hoy: string): Promise<FilaDeCobro[]> {
    const filas = (await this.listar()).filas;
    return filas.filter(
      ({ cobro, saldoAFavorCentavos }) =>
        cobro.estado === 'vigente' &&
        cobro.anticipo?.naturaleza === 'servicio' &&
        (cobro.anticipo.fechaPactadaDePrestacion ?? hoy) < hoy &&
        saldoAFavorCentavos > 0,
    );
  }

  private leida(cargoId: string): Omit<AplicacionLeida, 'id' | 'montoCentavos'> {
    const documento = this.documentos.lista.find(({ id }) => id === cargoId);
    return {
      cargoId,
      documento: documento ? etiquetaDe(documento) : cargoId,
      tipo: documento?.tipo ?? '',
      autorizacionFel: null,
      vigente: true,
    };
  }
}

export class NumeradorEnMemoria implements NumeradorDeRecibos {
  private ultimo = 0;
  readonly numeracionId = crypto.randomUUID();

  async siguiente(): Promise<NumeroDeRecibo> {
    this.ultimo += 1;
    const numeroImpreso = numeroImpresoDelRecibo({ prefijo: 'RC', numero: this.ultimo, anio: 0 });
    return { numeracionId: this.numeracionId, numero: this.ultimo, anio: 0, numeroImpreso };
  }
}

export class RetencionesEnMemoria implements RetencionesDelLibro {
  disponibles: RetencionDelClienteParaDestino[] = [];
  informadas: RetencionPorInformar[] = [];
  avisosAlInformar: string[] = [];
  descontadas: Array<{ retencionId: string; cobroId: string | null; fecha: string | null }> = [];

  async delCliente(): Promise<RetencionDelClienteParaDestino[]> {
    return this.disponibles;
  }

  async informar(
    _operador: Operador,
    retencion: RetencionPorInformar,
  ): Promise<{ retencionId: string; avisos: string[] }> {
    this.informadas.push(retencion);
    return { retencionId: crypto.randomUUID(), avisos: this.avisosAlInformar };
  }

  async marcarDescontada(
    _operador: Operador,
    retencion: { retencionId: string; cobroId: string | null; fecha: string | null },
  ) {
    this.descontadas.push(retencion);
  }
}

export class EntornoEnMemoria implements EntornoDelCobro {
  caja = false;
  bancos = true;
  general = true;

  async cajaEncendida(): Promise<boolean> {
    return this.caja;
  }

  async bancosActivo(): Promise<boolean> {
    return this.bancos;
  }

  async regimenGeneral(): Promise<boolean> {
    return this.general;
  }
}

export class ConfiguracionEnMemoria implements ConfiguracionDeCobros {
  tope = 0;
  tratamiento: TratamientoDeAnticipos = 'aviso';

  async topeDelDirectoCentavos(): Promise<number> {
    return this.tope;
  }

  async tratamientoDeAnticipos(): Promise<TratamientoDeAnticipos> {
    return this.tratamiento;
  }
}

/** Autorizaciones de un solo uso: se siembran con su acción y su hash y se consumen una vez. */
export class AutorizacionesEnMemoria implements AutorizacionesDeOperacion {
  vigentes = new Map<string, { accion: string; hash: string }>();

  async consumir(_operador: Operador, { autorizacionId, accion, hash }: AutorizacionPorConsumir): Promise<boolean> {
    const autorizacion = this.vigentes.get(autorizacionId);
    if (autorizacion?.accion !== accion || autorizacion.hash !== hash) return false;
    this.vigentes.delete(autorizacionId);
    return true;
  }
}
