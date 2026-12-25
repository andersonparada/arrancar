import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirSinFaltantePosterior } from '../../../dominio/conteos/reglas-de-ajuste.js';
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
    await this.exigirSinFaltante(plan);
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
    return detalleDelDeposito(this.dependencias.lecturas, nuevo);
  }

  /** Corregir solo la boleta o la cuenta no cambia lo que un conteo midió. */
  private async exigirSinFaltante({ anterior, calculado }: Awaited<ReturnType<typeof prepararCorreccion>>) {
    const mismaFecha = calculado.fecha === anterior.fecha;
    if (mismaFecha && calculado.totalDeRecibosCentavos === anterior.totalDeRecibosCentavos) return;
    exigirSinFaltantePosterior(calculado.fecha, await this.dependencias.ajustesDeConteo.fechaDelUltimo('faltante'));
  }
}
