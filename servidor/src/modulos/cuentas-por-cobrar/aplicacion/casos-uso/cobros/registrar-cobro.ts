import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RetencionDeCobroRegistrada } from '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { Cobro, CobroNuevo } from '../../../dominio/cobros/cobro.js';
import { CobroRegistrado, destinoDelDinero } from '../../../dominio/cobros/eventos-de-cobros.js';
import { fotoDeSaldos } from '../../../dominio/cobros/clases-de-recibo.js';
import { exigirLineasValidas } from '../../../dominio/aplicacion-de-abono.js';
import { saldoAFavorDelCobro } from '../../../dominio/cobros/lineas-del-cobro.js';
import { datosDeCobroDto, type CobroConDetalleDto } from '../../dto/cobro.dto.js';
import { AjustesAlCobrar, type DiferenciaRevisada } from '../../apoyo/ajustes/ajustes-al-cobrar.js';
import { armarElCobro } from '../../apoyo/cobros/armar-el-cobro.js';
import { ControlesDelDirecto } from '../../apoyo/cobros/controles-del-directo.js';
import type { DependenciasDeCobrar } from '../../apoyo/cobros/dependencias-de-cobros.js';
import { detalleDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import { retencionesDelEvento } from '../../apoyo/cobros/retenciones-del-evento.js';
import { fechasDeEfecto, type FechasDeEfecto } from '../../apoyo/cobros/fechas-de-efecto.js';
import { lineasEnCentavos, type PeticionDeCobro } from '../../apoyo/cobros/peticion-de-cobro.js';
import { OrigenDelDinero } from '../../apoyo/cobros/origen-del-dinero.js';
import type { NuevaAplicacionDeCobro } from '../../puertos/puertos-de-cobros.js';
import { ReintentoDelCobro, type HuellaDelCobro } from '../../apoyo/cobros/reintento-del-cobro.js';
import { RevisorDelCobro, type CobroRevisado } from '../../apoyo/cobros/revisor-del-cobro.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/** Cada línea con la fecha desde la que cuenta en su cargo. */
const conFechaDeEfecto = <L extends { cargoId: string }>(
  { de }: FechasDeEfecto,
  lineas: readonly L[],
): Array<L & { fecha: string }> => lineas.map((linea) => ({ ...linea, fecha: de(linea.cargoId) }));

/** La cuenta del depósito que se ordena o la de la nota que se liga. */
const cuentaDondeEntro = (pedido: PeticionDeCobro, { dinero }: CobroRevisado): string | null => {
  if (pedido.forma === 'deposito') return pedido.cuentaBancariaId!;
  return pedido.forma === 'nota_ligada' ? dinero.nota!.cuentaBancariaId : null;
};

type CobroSinEstado = Omit<Cobro, 'estado' | 'depositoDeEfectivoId' | 'rechazo'>;
type CobroPorGuardar = CobroRevisado & { diferencias: DiferenciaRevisada[]; efecto: FechasDeEfecto };
type ConHuella = { huella: HuellaDelCobro };
type DelEvento = {
  revisado: CobroPorGuardar;
  aplicaciones: NuevaAplicacionDeCobro[];
  retenciones: RetencionDeCobroRegistrada[];
  cuentaBancariaId: string | null;
};

/**
 * Registra un cobro (§8.3 de cartera, §24.8-E y §24.10-F): el dinero que entregó un cliente, aplicado a sus cargos y
 * con las retenciones que descontó. Es todo o nada, en una sola transacción. Cuatro formas: un **depósito** (ordena
 * a Bancos la nota de crédito «Cobros a clientes»), una **nota ligada** (usa una nota que Bancos ya tenía marcada),
 * **solo retenciones** (baja el saldo sin dinero) y **directo** (sin caja ni banco: con sus controles). Lo que sobra
 * de lo cobrado queda a favor del cliente; sin cargos es un anticipo, con su aviso. Numera el recibo lo más tarde
 * posible, para que la espera del correlativo dure poco (§25.4).
 */
export class RegistrarCobro extends CasoDeUsoConFuncion<PeticionDeCobro, CobroConDetalleDto> {
  readonly requisito = requiere('cartera');

  private readonly revisor: RevisorDelCobro;
  private readonly origen: OrigenDelDinero;
  private readonly directo: ControlesDelDirecto;
  private readonly ajustes: AjustesAlCobrar;
  private readonly reintento: ReintentoDelCobro;

  constructor(private readonly dependencias: DependenciasDeCobrar) {
    super(dependencias.guardia);
    this.revisor = new RevisorDelCobro(dependencias);
    this.origen = new OrigenDelDinero(dependencias);
    this.directo = new ControlesDelDirecto(dependencias);
    this.ajustes = new AjustesAlCobrar(dependencias);
    this.reintento = new ReintentoDelCobro(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si el cliente no existe; AccesoDenegado si cobra directo sin su permiso.
   * @throws ClaveDeIdempotenciaReutilizada si la clave ya se usó con otro contenido.
   * @throws CobroAntesDeLaReapertura
   * @throws las reglas de cobros y anticipos (`dominio/cobros/errores-*`), las de aplicaciones y CobroDirectoSinSegundaPersona.
   */
  protected async correr(operador: Operador, pedido: PeticionDeCobro): Promise<CobroConDetalleDto> {
    const { previo, huella } = await this.reintento.revisar(pedido);
    if (previo) return previo;
    const lineas = lineasEnCentavos(pedido);
    exigirLineasValidas(lineas);
    const { publicadorEventos, lecturas } = this.dependencias;
    const revisado = await this.revisor.revisar(operador, pedido, lineas);
    const delDinero = await this.directo.avisosContraAjustes(pedido, revisado.fecha);
    const porGuardar = await this.fechar(operador, pedido, revisado);
    const { cobro, evento } = await this.guardar(operador, pedido, { ...porGuardar, huella });
    await publicadorEventos.publicar([evento]);
    await this.ajustes.guardar(operador, cobro, porGuardar.diferencias);
    await this.dependencias.cobros.fijarReserva(cobro.id);
    const avisos = [...revisado.avisos, ...porGuardar.efecto.avisos, ...delDinero];
    return detalleDelCobro(lecturas, cobro.id, avisos);
  }

  /** Las diferencias revisadas y desde qué día cuenta el cobro en cada cargo. */
  private async fechar(operador: Operador, pedido: PeticionDeCobro, revisado: CobroRevisado): Promise<CobroPorGuardar> {
    const revisadas = await this.ajustes.revisar(operador, pedido, revisado);
    const { fecha, cargos, lineas, retenciones } = revisado;
    const rebajas = [...lineas, ...retenciones, ...revisadas];
    const efecto = await fechasDeEfecto(this.dependencias, operador, { fecha, cargos, rebajas });
    const diferencias = revisadas.map((una) => ({ ...una, fecha: efecto.de(una.cargoId) }));
    return { ...revisado, diferencias, efecto };
  }

  private async guardar(operador: Operador, pedido: PeticionDeCobro, revisado: CobroPorGuardar & ConHuella) {
    const { cobros } = this.dependencias;
    const cobroId = crypto.randomUUID();
    const movimientoId = await this.movimientoDelCobro(operador, { pedido, revisado, cobroId });
    const { fecha, clase } = revisado;
    const numero = await this.dependencias.numerador.siguiente(operador, { fecha, clase, cajaId: null });
    const saldos = await this.saldosDelRecibo(pedido.clienteId, revisado);
    const armado = armarElCobro({ pedido, revisado, cobroId, movimientoId, numero, saldos });
    const cobro: CobroNuevo = { ...armado, ...revisado.huella };
    if (pedido.forma === 'directo') {
      await this.controlarElDirecto(operador, cobro, { pedido, lineas: revisado.lineas });
    }
    await cobros.agregar(cobro);
    const aplicaciones = conFechaDeEfecto(revisado.efecto, revisado.lineas);
    await cobros.agregarAplicaciones(cobro, aplicaciones);
    await cobros.agregarRetenciones(cobro, revisado.retenciones);
    await this.avisarALibroDeVentas(operador, cobro, revisado);
    const cuentaBancariaId = cuentaDondeEntro(pedido, revisado);
    const conFecha = conFechaDeEfecto(revisado.efecto, revisado.retenciones);
    const retenciones = await retencionesDelEvento(this.dependencias.retenciones, operador, conFecha);
    const delEvento = { revisado, aplicaciones, retenciones, cuentaBancariaId };
    return { cobro, evento: this.evento(operador, cobro, delEvento) };
  }

  /** La deuda de la clase del recibo antes de aplicar nada y lo que quedará después, sin lo que se perdona al cobrar. */
  private async saldosDelRecibo(clienteId: string, { clase, lineas, retenciones, diferencias }: CobroPorGuardar) {
    const anterior = await this.dependencias.deudas.de(clienteId, clase);
    return fotoDeSaldos(anterior, [...lineas, ...retenciones, ...diferencias]);
  }

  /** El movimiento de Bancos: el que se crea para un depósito, la nota que se liga o ninguno. */
  private async movimientoDelCobro(
    operador: Operador,
    { pedido, revisado, cobroId }: { pedido: PeticionDeCobro; revisado: CobroRevisado; cobroId: string },
  ): Promise<string | null> {
    if (pedido.forma === 'nota_ligada') return revisado.dinero.nota!.movimientoId;
    if (pedido.forma !== 'deposito') return null;
    return this.origen.registrarElDeposito(
      operador,
      { cobroId, pedido, fecha: revisado.fecha },
      { montoCentavos: revisado.dinero.montoCentavos, beneficiario: revisado.clienteNombre },
    );
  }

  /** Segunda persona sobre el tope y rastro de la creación (§24.8-E, condiciones 2 y 4). */
  private async controlarElDirecto(
    operador: Operador,
    cobro: CobroNuevo,
    { pedido, lineas }: { pedido: PeticionDeCobro; lineas: CobroRevisado['lineas'] },
  ): Promise<void> {
    const { clienteId, montoCentavos, medio, fecha, referencia, bancoDelCheque } = cobro;
    const operacion = {
      clienteId,
      montoCentavos,
      medio: medio!,
      fecha,
      referencia,
      bancoDelCheque,
      documentos: lineas,
    };
    const autorizacion = await this.directo.exigirSegundaPersona(operador, {
      operacion,
      autorizacionId: pedido.autorizacionId,
    });
    await this.directo.auditarLaCreacion(
      datosDeCobroDto({ ...cobro, estado: 'vigente', depositoDeEfectivoId: null, rechazo: null }),
      autorizacion,
    );
  }

  /** Cada cargo cobrado ya tiene aplicaciones (no se puede eliminar en el libro) y cada retención queda descontada. */
  private async avisarALibroDeVentas(operador: Operador, cobro: CobroNuevo, revisado: CobroRevisado): Promise<void> {
    const { libro, retenciones } = this.dependencias;
    for (const { documento } of revisado.cargos.values()) {
      if (documento.documentoId) await libro.marcar(operador, documento.documentoId, true);
    }
    for (const { retencionId } of revisado.retenciones) {
      await retenciones.marcarDescontada(operador, { retencionId, cobroId: cobro.id, fecha: cobro.fecha });
    }
  }

  private evento(
    operador: Operador,
    cobro: CobroSinEstado,
    { revisado, aplicaciones, retenciones, cuentaBancariaId }: DelEvento,
  ): CobroRegistrado {
    return new CobroRegistrado({
      cobroId: cobro.id,
      empresaId: operador.empresaId,
      ...{ clienteId: cobro.clienteId, forma: cobro.forma, medio: cobro.medio, fecha: cobro.fecha },
      ...{ montoCentavos: cobro.montoCentavos, movimientoId: cobro.movimientoId, cuentaBancariaId },
      destinoDelDinero: destinoDelDinero(cobro),
      aplicaciones,
      retenciones,
      saldoAFavorCentavos: saldoAFavorDelCobro(cobro.montoCentavos, revisado.lineas),
      esAnticipo: revisado.anticipo !== null,
    });
  }
}
