import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirNoAntesDeSusPagos } from '../../../../core/compartido/dominio/anulaciones-encadenadas.js';
import { ejecutarYPublicar } from '../ejecutar-y-publicar.js';
import { motivoValido } from '../../../dominio/ciclo-de-vida.js';
import type { RetiroDeEfectivo } from '../../../dominio/retiros.js';
import type { RetiroDto } from '../../dto/retiros.dto.js';
import { MODULO_DE_ORIGEN } from '../pagos/orden-a-bancos.js';
import { AnuladorDelRetiro } from './anulador-del-retiro.js';
import { retiroBloqueado } from './bloqueo-del-retiro.js';
import type { DependenciasDeRetiros } from './dependencias-de-retiros.js';
import { LectorDelRetiro } from './lector-del-retiro.js';

export interface PeticionParaAnularRetiro {
  retiroId: string;
  motivo: string;
  /** `AAAA-MM-DD`: la fecha del inverso en Bancos; por omisión decide Bancos (hoy). */
  fecha?: string;
}

/**
 * Anula un retiro desde Cuentas por pagar (`retiros.anular`): bloquea el movimiento de Bancos y el retiro, revisa que esté
 * abierto, sin pagos vigentes y con el cheque sin cobrar, ordena a Bancos anular el cheque o la nota (a la antigua o con
 * inverso; si Bancos lanza, nada cambia), lo deja `anulado` con su fecha contable, audita `anular` con el retiro como estaba
 * y publica `retiro_anulado` al confirmar.
 */
export class AnularRetiro {
  private readonly anulador: AnuladorDelRetiro;
  private readonly lector: LectorDelRetiro;

  constructor(private readonly dependencias: DependenciasDeRetiros) {
    this.anulador = new AnuladorDelRetiro(dependencias);
    this.lector = new LectorDelRetiro(dependencias);
  }

  /** @throws MotivoInvalido, RecursoNoEncontrado, RetiroYaAnulado, RetiroLiquidado, RetiroConPagos, RetiroCobrado y lo que rechace Bancos. */
  async ejecutar(operador: Operador, pedido: PeticionParaAnularRetiro): Promise<RetiroDto> {
    const motivo = motivoValido(pedido.motivo);
    const { dto } = await ejecutarYPublicar(this.dependencias, operador, {
      trabajo: async () => {
        const retiro = await retiroBloqueado(this.dependencias, pedido.retiroId);
        await this.anulador.revisar(retiro);
        const hecha = await this.anularEnBancos(operador, retiro, { ...pedido, motivo });
        const eventos = await this.anulador.anular(operador, retiro, {
          motivo,
          enBancos: hecha.forma,
          fechaDelInverso: hecha.fechaDelInverso,
        });
        const anulado = (await this.dependencias.retiros.buscar(retiro.id))!;
        return { dto: await this.lector.leer(operador, anulado), eventos };
      },
      eventos: ({ eventos }) => eventos,
    });
    return dto;
  }

  /** Con un pago ya deshecho en otro mes, el retiro lleva inverso, en la fecha pedida (u hoy) y no antes que ese pago. */
  private async anularEnBancos(operador: Operador, retiro: RetiroDeEfectivo, pedido: PeticionParaAnularRetiro) {
    const ultima = await this.anulador.anulacionDePagosEnOtroMes(retiro.id);
    const fecha = ultima ? (pedido.fecha ?? (await this.dependencias.reloj.hoy(operador))) : pedido.fecha;
    if (ultima) exigirNoAntesDeSusPagos(fecha!, ultima);
    return this.dependencias.bancos.anularMovimiento(operador, {
      origen: { modulo: MODULO_DE_ORIGEN, documentoId: retiro.id },
      movimientoId: retiro.movimientoId,
      motivo: `Anulado desde Cuentas por pagar: ${pedido.motivo}`,
      ...(fecha ? { fecha } : {}),
      ...(ultima && { conInverso: true as const, fechaExacta: true as const }),
    });
  }
}
