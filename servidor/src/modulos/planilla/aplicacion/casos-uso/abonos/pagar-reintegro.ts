import { ReintegroNoEstaPorPagar } from '../descuentos/errores-de-anticipos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import { ReintegroExcedeLoDescontado, ReintegroRequiereAprobacion } from '../../../dominio/abonos/errores-de-abono.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { aAbonoDto } from '../../dto/abono.dto.js';
import { esVisible, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { SolicitudDeReintegro } from '../../dto/reintegro.dto.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import {
  descuentoBloqueado,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
} from '../descuentos/dependencias-de-descuentos.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';
import { publicarReintegroRegistrado } from './eventos-de-abonos.js';
import { maximoAPagar } from './maximo-del-descuento.js';
import { ordenarElPago } from './pago-del-reintegro.js';
import { dejarRastroDeQuienPaga } from './rastro-de-quien-paga.js';

export type DependenciasDePagoDeReintegro = DependenciasDeReintegros & {
  separacion: Pick<PoliticasDeAnticipos, 'separacionDeFunciones'>;
};

export type PagoDeReintegroPedido = Pick<
  SolicitudDeReintegro,
  'fecha' | 'cuentaBancariaId' | 'chequeraId' | 'chequeId' | 'referencia'
> & { forma: 'transferencia' | 'cheque' };

type Datos = { descuentoId: string; reintegroId: string; pago: PagoDeReintegroPedido; vista: VistaDeDescuentos };

interface PorPagar {
  antes: DescuentoDto;
  reintegro: AbonoRegistrado;
  pago: PagoDeReintegroPedido;
}

/**
 * Paga por Bancos un reintegro «por pagar»: vuelve a medir el máximo con el descuento bloqueado, ordena la transferencia o
 * el cheque y lo deja vigente. Guarda el descuento (una planilla calculada debe recalcularse), audita `pagar` y publica
 * `planilla.reintegro_registrado` con la fecha del pago (§37.20).
 */
export class PagarReintegro {
  constructor(private readonly dependencias: DependenciasDePagoDeReintegro) {}

  /**
   * @throws MontosSinPermiso, RecursoNoEncontrado, ReintegroNoEstaPorPagar, ReintegroExcedeLoDescontado,
   *   ReintegroRequiereAprobacion (quien lo registró no lo paga), ReintegroSinMedio, PeriodoContableCerrado y lo de Bancos.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.pagar(operador, datos));
  }

  private async pagar(operador: Operador, datos: Datos) {
    const { descuentos, consultas, abonos } = this.dependencias;
    const descuento = await descuentoBloqueado(descuentos, datos.descuentoId);
    const antes = await consultas.obtener(datos.descuentoId);
    const reintegro = await abonos.bloquear(datos.reintegroId);
    if (reintegro?.descuentoId !== datos.descuentoId || !esVisible(antes, datos.vista)) {
      throw new RecursoNoEncontrado('El reintegro');
    }
    if (reintegro.estado !== 'por_pagar') throw new ReintegroNoEstaPorPagar();
    const maximo = maximoAPagar(antes, reintegro.montoCentavos);
    if (reintegro.montoCentavos > maximo) throw new ReintegroExcedeLoDescontado(deCentavos(maximo));
    const advertencias = await this.separar(operador, { antes, reintegro, pago: datos.pago });
    const pagado = await this.sacarElDinero(operador, { antes, reintegro, pago: datos.pago });
    await descuentos.guardar(descuento);
    await this.informar(operador, { antes, pagado });
    return { ...aAbonoDto(pagado), pendienteDePago: false, advertencias };
  }

  /** Quien lo registró no lo paga si Bancos aplica su aprobación o la empresa lo bloquea; si no, aviso y auditoría. */
  private async separar(operador: Operador, { antes, reintegro, pago }: PorPagar): Promise<AvisoDePago[]> {
    if (reintegro.registradoPor !== operador.usuarioId) return [];
    const { bancos, separacion, consultas } = this.dependencias;
    const beneficiario = (await consultas.nombreDelTrabajador(antes.trabajadorId)) ?? '';
    const tipo = pago.forma === 'cheque' ? ('cheque' as const) : ('nota_de_debito' as const);
    const { montoCentavos, fecha } = reintegro;
    const { aplica } = await bancos.evaluarAprobacion(operador, { tipo, beneficiario, montoCentavos, fecha });
    if (aplica || (await separacion.separacionDeFunciones(operador)) === 'bloquear') {
      throw new ReintegroRequiereAprobacion(aplica ? undefined : 'Quien registra un reintegro no lo paga.');
    }
    return [await dejarRastroDeQuienPaga(this.dependencias.auditoria, { operador, abono: reintegro })];
  }

  private async sacarElDinero(operador: Operador, { antes, reintegro, pago }: PorPagar): Promise<AbonoRegistrado> {
    const fecha = await fechaDeOperacion(this.dependencias, operador, pago.fecha);
    const pedido = {
      antes,
      solicitud: { ...pago, monto: deCentavos(reintegro.montoCentavos), motivo: reintegro.motivo },
      reintegroId: reintegro.id,
      montoCentavos: reintegro.montoCentavos,
      fecha,
    };
    const { movimientoId } = await ordenarElPago(this.dependencias, operador, { pedido, forma: pago.forma });
    const pagoHecho = { forma: pago.forma, movimientoId, pagadoPor: operador.usuarioId, fechaDePago: fecha };
    await this.dependencias.abonos.pagar(reintegro.id, pagoHecho);
    return { ...reintegro, ...pagoHecho, estado: 'vigente' };
  }

  private async informar(operador: Operador, datos: { antes: DescuentoDto; pagado: AbonoRegistrado }): Promise<void> {
    const { antes, pagado } = datos;
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: antes.id,
      accion: 'pagar',
      anterior: { reintegro: aAbonoDto(pagado), saldoAntes: antes.saldo },
    });
    const movimiento = { ...pagado, fecha: pagado.fechaDePago! };
    await publicarReintegroRegistrado(this.dependencias, { operador, descuento: antes, movimiento });
  }
}
