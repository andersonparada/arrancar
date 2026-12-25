import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { EntregaNoEstaMarcada } from '../../../dominio/errores-de-entrega.js';
import type { PagoDePlanilla, ReciboDelPago, RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { EntregaNoPosible, PagoYaAnulado } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirMotivoDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import { exigirRetiroAbierto } from '../../../dominio/pagos/reglas-de-retiro.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import { dejarRastroDeDeshacer, revisarQuienDeshace } from '../entregas/separacion-al-deshacer.js';
import { exigirAlcanceCompletoDelPago } from './alcance-del-pago.js';
import { AnularPago } from './anular-pago.js';
import {
  exigirMontosParaPagar,
  pagoParaModificar,
  RECURSO_DE_PAGOS,
  retiroParaModificar,
  type DependenciasDePagos,
} from './dependencias-de-pagos.js';
import { fichaDelPagoPorId, fichaParaAuditar } from './ficha-del-pago.js';
import { QuitarDePagoSinBanco } from './quitar-de-pago-sin-banco.js';

export type DependenciasDeDeshacerRecibo = DependenciasDePagos & {
  politicasDeAnticipos: Pick<PoliticasDeAnticipos, 'separacionDeFunciones'>;
};

interface Datos {
  pagoId: string;
  reciboId: string;
  motivo: string;
  vista: VistaDeMontos;
}

interface Revisado {
  pago: PagoDePlanilla;
  recibo: ReciboDelPago;
  /** Nulo en el efectivo sin banco. */
  retiro: RetiroDePlanilla | null;
}

/** El recibo entregado de un pago en efectivo vigente. @throws PagoYaAnulado, EntregaNoPosible, EntregaNoEstaMarcada */
function reciboEntregado(pago: PagoDePlanilla, reciboId: string): ReciboDelPago {
  if (pago.estado === 'anulado') throw new PagoYaAnulado();
  if (pago.forma !== 'efectivo' && pago.forma !== 'efectivo_sin_banco') {
    throw new EntregaNoPosible('Solo se deshace la entrega de un pago en efectivo.');
  }
  const recibo = pago.recibos.find((r) => r.reciboId === reciboId && r.vigente);
  if (!recibo || recibo.entregadoEn === null) throw new EntregaNoEstaMarcada();
  return recibo;
}

/**
 * Una persona no recibió el efectivo que quedó marcado como entregado (`planilla.pagos.anular`). Con un retiro abierto,
 * se borra su marca y el dinero sigue con el custodio. En el efectivo sin banco sale del pago y su recibo queda por
 * pagar; si era la única, el pago se anula. Los demás recibos no cambian.
 */
export class DeshacerEntregaDeRecibo {
  private readonly anulador: AnularPago;
  private readonly quitar: QuitarDePagoSinBanco;

  constructor(private readonly dependencias: DependenciasDeDeshacerRecibo) {
    this.anulador = new AnularPago(dependencias);
    this.quitar = new QuitarDePagoSinBanco(dependencias);
  }

  /**
   * @throws MontosSinPermiso, MotivoDePagoInvalido, RecursoNoEncontrado, PagoYaAnulado, EntregaNoPosible,
   *   EntregaNoEstaMarcada, RetiroNoAbierto, PagoFueraDeAlcance, PeriodoContableCerrado y QuienMarcoNoDeshace.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<PagoDto> {
    exigirMontosParaPagar(datos.vista);
    const motivo = exigirMotivoDePago(datos.motivo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const revisado = await this.revisar(datos);
      const conflicto = await this.conflictoDe(operador, revisado);
      const aviso = conflicto ? [await this.rastroDelConflicto(operador, { pagoId: datos.pagoId, motivo })] : [];
      const ficha = await this.deshacer(operador, { ...revisado, motivo, vista: datos.vista });
      return { ...ficha, avisos: aviso };
    });
  }

  private async revisar({ pagoId, reciboId }: Datos): Promise<Revisado> {
    const { pagos, retiros, consultas } = this.dependencias;
    const pago = await pagoParaModificar(pagos, pagoId);
    const recibo = reciboEntregado(pago, reciboId);
    if (pago.retiroId === null) {
      await exigirAlcanceCompletoDelPago(consultas, pago);
      return { pago, recibo, retiro: null };
    }
    const retiro = await retiroParaModificar(retiros, pago.retiroId);
    exigirRetiroAbierto(retiro);
    return { pago, recibo, retiro };
  }

  private conflictoDe(operador: Operador, { recibo, retiro }: Revisado): Promise<boolean> {
    const marco = retiro ? retiro.custodioUsuarioId : recibo.entregadoPor;
    const conflicto = marco === operador.usuarioId;
    return revisarQuienDeshace(this.dependencias, { operador, conflicto, retiro });
  }

  private rastroDelConflicto(operador: Operador, datos: { pagoId: string; motivo: string }) {
    const rastro = { operador, recurso: RECURSO_DE_PAGOS, registroId: datos.pagoId, motivo: datos.motivo };
    return dejarRastroDeDeshacer(this.dependencias.auditoria, rastro);
  }

  private async deshacer(
    operador: Operador,
    datos: Revisado & { motivo: string; vista: VistaDeMontos },
  ): Promise<PagoDto> {
    const { pago, recibo, retiro, motivo, vista } = datos;
    const quedan = pago.recibos.filter((r) => r.vigente && r.reciboId !== recibo.reciboId);
    if (retiro === null && quedan.length === 0) {
      return this.anulador.enLaTransaccion(operador, { pago, solicitud: { motivo }, vista });
    }
    await this.dejarRastro({ pago, motivo });
    if (retiro) await this.dependencias.pagos.deshacerEntrega(pago.id, recibo.reciboId);
    else await this.quitar.ejecutar(operador, { pago, recibo, quedan, motivo });
    return fichaDelPagoPorId(this.dependencias, pago.id, { vista });
  }

  /** El pago como estaba, con quién entregó, cuándo y con qué constancia. */
  private async dejarRastro({ pago, motivo }: { pago: PagoDePlanilla; motivo: string }): Promise<void> {
    const anterior = await fichaParaAuditar(this.dependencias, pago);
    const entrada = { recurso: RECURSO_DE_PAGOS, registroId: pago.id, accion: 'corregir' as const };
    await this.dependencias.auditoria.registrar({ ...entrada, anterior, motivo });
  }
}
