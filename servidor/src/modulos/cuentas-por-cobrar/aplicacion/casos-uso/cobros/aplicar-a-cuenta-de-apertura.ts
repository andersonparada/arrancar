import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirLineasValidas, motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { claseUnicaDeRecibo } from '../../../dominio/cobros/clases-de-recibo.js';
import { exigirSoloSaldosIniciales, fechaDeLaApertura } from '../../../dominio/cobros/apertura.js';
import type { CobroDeApertura } from '../../../dominio/cobros/cobro.js';
import { CorrijaElSaldoInicial } from '../../../dominio/cobros/errores-de-apertura.js';
import { CobroRegistrado, destinoDelDinero } from '../../../dominio/cobros/eventos-de-cobros.js';
import { exigirQueCabenEnCadaCargo, sumaDe, type CargoParaCobrar } from '../../../dominio/cobros/lineas-del-cobro.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import { FechaDeInicioSinRegistrar } from '../../../dominio/saldos-iniciales/errores.js';
import type { AplicacionACargo } from '../../../dominio/reparto-de-abono.js';
import { CargosDelCobro } from '../../apoyo/cobros/cargos-del-cobro.js';
import { RECURSO_DE_COBROS } from '../../apoyo/cobros/dependencias-de-cobros.js';
import type { DependenciasDeApertura } from '../../apoyo/cobros/dependencias-de-apertura.js';
import { exigirQueYaCaben, reaperturas } from '../../apoyo/saldo-reabierto.js';
import { detalleDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import { lineasEnCentavos } from '../../apoyo/cobros/peticion-de-cobro.js';
import { CORRELATIVO_DE_COBROS_INTERNOS } from '../../apoyo/saldos-iniciales/dependencias-de-saldos-iniciales.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeApertura {
  clienteId: string;
  aplicaciones: Array<{ cargoId: string; monto: string }>;
  motivo: string;
  /** Solo con la carga ya cerrada; por omisión, hoy. */
  fecha?: string | undefined;
}

interface Elegida {
  cerrada: boolean;
  fecha: string;
  hoy: string;
}

interface Revisado {
  motivo: string;
  fecha: string;
  lineas: AplicacionACargo[];
  cargos: Map<string, CargoParaCobrar>;
}

/**
 * Da por cobrados saldos iniciales sin dinero, con la cuenta de apertura (§8.3 de cartera): lo que ya estaba cobrado
 * antes de la fecha de inicio. Con la carga abierta la fecha es la de inicio y el saldo debe tener movimientos (si no,
 * se corrige en Saldos iniciales); cerrada, es la corrección de un error. No toca Bancos ni se entrega recibo. Audita
 * `ajustar` con los cargos como estaban y el motivo.
 */
export class AplicarACuentaDeApertura extends CasoDeUsoConFuncion<PeticionDeApertura, CobroConDetalleDto> {
  readonly requisito = requiere('cartera');

  private readonly cargos: CargosDelCobro;

  constructor(private readonly dependencias: DependenciasDeApertura) {
    super(dependencias.guardia);
    this.cargos = new CargosDelCobro(dependencias);
  }

  /**
   * @throws MotivoInvalido, FechaDeInicioSinRegistrar, FechaDeCobroInvalida, SoloSaldosIniciales,
   * CorrijaElSaldoInicial, RecibosDeDosClases y las reglas de cargos y montos.
   */
  protected async correr(operador: Operador, pedido: PeticionDeApertura): Promise<CobroConDetalleDto> {
    const revisado = await this.revisar(operador, pedido);
    const cobro = await this.armar(pedido.clienteId, revisado);
    await this.guardar(cobro, revisado);
    await this.dependencias.publicadorEventos.publicar([evento(operador, cobro, revisado.lineas)]);
    return detalleDelCobro(this.dependencias.lecturas, cobro.id);
  }

  private async revisar(operador: Operador, pedido: PeticionDeApertura): Promise<Revisado> {
    const { cargaInicial, reloj } = this.dependencias;
    const motivo = motivoValido(pedido.motivo);
    const lineas = lineasEnCentavos(pedido);
    exigirLineasValidas(lineas);
    const { fechaDeInicio, cerrada } = await cargaInicial.obtener(operador);
    if (fechaDeInicio === null) throw new FechaDeInicioSinRegistrar();
    const hoy = await reloj.hoy(operador);
    const elegida = fechaDeLaApertura({ cargaCerrada: cerrada, fechaDeInicio, fecha: pedido.fecha, hoy });
    const indices = new Map(lineas.map(({ cargoId }, indice) => [cargoId, indice]));
    const cargos = await this.cargos.cargar(pedido.clienteId, indices);
    const documentos = [...cargos.values()].map(({ documento }) => documento);
    exigirSoloSaldosIniciales(documentos);
    claseUnicaDeRecibo(documentos);
    exigirQueCabenEnCadaCargo(cargos, { lineas, retenciones: [] });
    if (!cerrada) await this.exigirMovimientos(cargos);
    const fecha = await this.fechaEnQueCabe(lineas, { cerrada, fecha: elegida, hoy });
    return { motivo, fecha, lineas, cargos };
  }

  /**
   * En un saldo reabierto, con la carga cerrada se rechaza la fecha anterior al día en que cabe. Con la carga abierta la
   * fecha no se elige: el registro entero lleva ese día, porque un recibo anterior a su aplicación saldría a favor del
   * cliente sin que haya entrado dinero.
   */
  private async fechaEnQueCabe(lineas: AplicacionACargo[], { cerrada, fecha, hoy }: Elegida): Promise<string> {
    const { cabida } = this.dependencias;
    if (cerrada) {
      await exigirQueYaCaben(cabida, lineas, { fecha, hoy });
      return fecha;
    }
    const reabiertos = await reaperturas(cabida, lineas, hoy);
    return [fecha, ...reabiertos.values()].sort().at(-1)!;
  }

  private async exigirMovimientos(cargos: ReadonlyMap<string, CargoParaCobrar>): Promise<void> {
    for (const [id, { documento }] of cargos) {
      const tiene = await this.dependencias.saldosIniciales.tieneMovimientos(id);
      if (!tiene) throw new CorrijaElSaldoInicial(etiquetaDe(documento));
    }
  }

  private async armar(clienteId: string, { fecha, lineas, motivo, cargos }: Revisado): Promise<CobroDeApertura> {
    const claseDeRecibo = claseUnicaDeRecibo([...cargos.values()].map(({ documento }) => documento));
    const { numero, anio } = await this.dependencias.correlativos.siguiente(CORRELATIVO_DE_COBROS_INTERNOS, fecha);
    return {
      id: crypto.randomUUID(),
      clienteId,
      numeracionId: null,
      numero,
      anioDeNumero: anio,
      numeroImpreso: null,
      forma: 'cuenta_de_apertura',
      medio: null,
      fecha,
      montoCentavos: sumaDe(lineas),
      movimientoId: null,
      referencia: null,
      bancoDelCheque: null,
      anticipo: null,
      claseDeRecibo,
      grupoDePagoId: null,
      saldoAnteriorCentavos: null,
      saldoNuevoCentavos: null,
      motivo,
    };
  }

  private async guardar(cobro: CobroDeApertura, { lineas, cargos, motivo, fecha }: Revisado): Promise<void> {
    const { cobros, auditoria } = this.dependencias;
    await cobros.agregar(cobro);
    await cobros.agregarAplicaciones(
      cobro,
      lineas.map((linea) => ({ ...linea, fecha })),
    );
    const anterior = [...cargos.values()].map(({ documento, saldoCentavos }) => ({ ...documento, saldoCentavos }));
    await auditoria.registrar({
      recurso: RECURSO_DE_COBROS,
      registroId: cobro.id,
      accion: 'ajustar',
      anterior,
      motivo,
    });
  }
}

const evento = (operador: Operador, cobro: CobroDeApertura, lineas: readonly AplicacionACargo[]): CobroRegistrado =>
  new CobroRegistrado({
    cobroId: cobro.id,
    empresaId: operador.empresaId,
    clienteId: cobro.clienteId,
    forma: cobro.forma,
    medio: null,
    fecha: cobro.fecha,
    montoCentavos: cobro.montoCentavos,
    movimientoId: null,
    cuentaBancariaId: null,
    destinoDelDinero: destinoDelDinero(cobro),
    aplicaciones: lineas.map(({ cargoId, montoCentavos }) => ({ cargoId, montoCentavos, fecha: cobro.fecha })),
    retenciones: [],
    saldoAFavorCentavos: 0,
    esAnticipo: false,
  });
