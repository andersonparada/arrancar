import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDelDepositoCorregido, exigirSinFaltantePosterior } from '../../../dominio/conteos/papeles-atrasados.js';
import type { DepositoConRecibosDto } from '../../dto/deposito-de-efectivo.dto.js';
import {
  autorizarCorreccion,
  type DependenciasDeCorregir,
} from '../../apoyo/depositos-de-efectivo/autorizar-correccion.js';
import { detalleDelDeposito } from '../../apoyo/depositos-de-efectivo/detalle-del-deposito.js';
import {
  prepararCorreccion,
  type PeticionDeCorreccion,
} from '../../apoyo/depositos-de-efectivo/preparar-correccion.js';
import {
  exigirElTamanoDeLaLista,
  registrarElDeposito,
} from '../../apoyo/depositos-de-efectivo/registrar-el-deposito.js';
import { revertirElDeposito } from '../../apoyo/depositos-de-efectivo/revertir-el-deposito.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export interface SolicitudDeCorreccion {
  id: string;
  pedido: PeticionDeCorreccion;
  autorizacionId?: string | undefined;
}

type PlanDeCorreccion = Awaited<ReturnType<typeof prepararCorreccion>>;

const menorFecha = (una: string, otra: string): string => (una < otra ? una : otra);

/**
 * Corregir un depósito (CXC-DG-A): en una sola transacción revierte el anterior en Bancos y en el dinero guardado, registra
 * el nuevo y los liga. Si cambia la fecha o el total con el mes abierto, lo autoriza otra persona.
 */
export class CorregirDepositoDeEfectivo extends CasoDeUsoConFuncion<SolicitudDeCorreccion, DepositoConRecibosDto> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Solo pide Cartera si lleva recibos'));

  constructor(private readonly dependencias: DependenciasDeCorregir) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, DepositoYaAnulado, AutorizacionRequerida y lo mismo que depositar. */
  protected async correr(operador: Operador, solicitud: SolicitudDeCorreccion): Promise<DepositoConRecibosDto> {
    const { id, pedido } = solicitud;
    exigirElTamanoDeLaLista(pedido.cobroIds);
    if (pedido.cobroIds.length) await this.dependencias.guardia.exigir('cartera');
    const plan = await prepararCorreccion(this.dependencias, operador, { id, pedido });
    const avisos = await this.revisarContraAjustes(plan, pedido);
    const autorizacionId = plan.requiereOtraPersona
      ? await autorizarCorreccion(this.dependencias, operador, { plan, autorizacionId: solicitud.autorizacionId })
      : null;
    const nuevo = await registrarElDeposito(this.dependencias, operador, {
      pedido,
      calculado: { ...plan.calculado, reemplazaAId: id, motivoDeCorreccion: plan.motivo, autorizacionId },
      // Después de la nota nueva: al revés, Bancos rechazaría por sobregiro lo que ya se gastó.
      antesDeGuardar: () =>
        revertirElDeposito(this.dependencias, operador, {
          ...{ deposito: plan.anterior, motivo: plan.motivo, fechaExacta: plan.fechaDeReversa },
        }),
    });
    return { ...(await detalleDelDeposito(this.dependencias.lecturas, nuevo)), avisos };
  }

  /**
   * Corregir solo la boleta o la cuenta no cambia lo que un conteo midió, aunque con el mes cerrado se anote hoy.
   * @returns los avisos. @throws DepositoAntesDeUnFaltante
   */
  private async revisarContraAjustes(plan: PlanDeCorreccion, pedido: PeticionDeCorreccion): Promise<string[]> {
    const { anterior, calculado, fechaDeReversa } = plan;
    const antes = { fecha: anterior.fecha, totalCentavos: anterior.totalDeRecibosCentavos };
    const despues = { fecha: pedido.fecha ?? anterior.fecha, totalCentavos: calculado.totalDeRecibosCentavos };
    if (antes.fecha === despues.fecha && antes.totalCentavos === despues.totalCentavos) return [];
    const desde = menorFecha(antes.fecha, menorFecha(despues.fecha, calculado.fecha));
    const ajustes = await this.dependencias.ajustesDeConteo.desde(desde);
    exigirSinFaltantePosterior(menorFecha(fechaDeReversa, calculado.fecha), ajustes);
    const anotadoEn = await this.dependencias.depositos.anotadoEn(anterior.id);
    return avisosDelDepositoCorregido({ antes, despues, anotadoEn }, ajustes);
  }
}
