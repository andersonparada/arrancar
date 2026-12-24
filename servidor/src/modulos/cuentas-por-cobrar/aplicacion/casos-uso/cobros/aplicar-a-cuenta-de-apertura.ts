import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirLineasValidas, motivoValido } from '../../../dominio/aplicacion-de-abono.js';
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
import { reaperturas } from '../../apoyo/saldo-reabierto.js';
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

interface Revisado {
  /** Las líneas con el día desde el que cuentan: el del cobro o, si el saldo se reabrió, el primero en que caben. */
  fechadas: Array<AplicacionACargo & { fecha: string }>;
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
   * CorrijaElSaldoInicial y las reglas de cargos y montos.
   */
  protected async correr(operador: Operador, pedido: PeticionDeApertura): Promise<CobroConDetalleDto> {
    const revisado = await this.revisar(operador, pedido);
    const cobro = await this.armar(pedido.clienteId, revisado);
    await this.guardar(cobro, revisado);
    await this.dependencias.publicadorEventos.publicar([evento(operador, cobro, revisado.fechadas)]);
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
    const fecha = fechaDeLaApertura({ cargaCerrada: cerrada, fechaDeInicio, fecha: pedido.fecha, hoy });
    const indices = new Map(lineas.map(({ cargoId }, indice) => [cargoId, indice]));
    const cargos = await this.cargos.cargar(pedido.clienteId, indices);
    exigirSoloSaldosIniciales([...cargos.values()].map(({ documento }) => documento));
    exigirQueCabenEnCadaCargo(cargos, { lineas, retenciones: [] });
    if (!cerrada) await this.exigirMovimientos(cargos);
    const reabiertos = await reaperturas(this.dependencias.cabida, lineas, hoy);
    const fechadas = lineas.map((linea) => {
      const desde = reabiertos.get(linea.cargoId);
      return { ...linea, fecha: desde !== undefined && desde > fecha ? desde : fecha };
    });
    return { motivo, fecha, lineas, cargos, fechadas };
  }

  private async exigirMovimientos(cargos: ReadonlyMap<string, CargoParaCobrar>): Promise<void> {
    for (const [id, { documento }] of cargos) {
      const tiene = await this.dependencias.saldosIniciales.tieneMovimientos(id);
      if (!tiene) throw new CorrijaElSaldoInicial(etiquetaDe(documento));
    }
  }

  private async armar(clienteId: string, { fecha, lineas, motivo }: Revisado): Promise<CobroDeApertura> {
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
      claseDeRecibo: 'cobro',
      grupoDePagoId: null,
      saldoAnteriorCentavos: null,
      saldoNuevoCentavos: null,
      motivo,
    };
  }

  private async guardar(cobro: CobroDeApertura, { fechadas, cargos, motivo }: Revisado): Promise<void> {
    const { cobros, auditoria } = this.dependencias;
    await cobros.agregar(cobro);
    await cobros.agregarAplicaciones(cobro, fechadas);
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

const evento = (operador: Operador, cobro: CobroDeApertura, fechadas: Revisado['fechadas']): CobroRegistrado =>
  new CobroRegistrado({
    cobroId: cobro.id,
    empresaId: operador.empresaId,
    clienteId: cobro.clienteId,
    forma: cobro.forma,
    medio: null,
    fecha: cobro.fecha,
    montoCentavos: cobro.montoCentavos,
    movimientoId: null,
    destinoDelDinero: destinoDelDinero(cobro),
    aplicaciones: fechadas,
    retenciones: [],
    saldoAFavorCentavos: 0,
    esAnticipo: false,
  });
