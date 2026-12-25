import type { MedioDeRegreso } from '../../../dominio/devolucion-de-venta-directa.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import { ajusteDto } from '../../dto/ajuste.dto.js';
import { datosDeCobroDto } from '../../dto/cobro.dto.js';
import type { LineaPorAnular, RetencionPorDevolver } from '../../puertos/puertos-de-anulacion.js';
import type { AjusteDeSaldo } from '../../../dominio/ajuste-de-saldo.js';
import type { FormaDeAnulacion } from '../../../../core/contratos/bancos.contratos.js';
import { anularElAjuste } from '../ajustes/anular-el-ajuste.js';
import { anularElCruce } from '../saldo-a-favor/anular-el-cruce.js';
import { soltarCargo } from '../saldo-a-favor/soltar-cargo.js';
import { RECURSO_DE_COBROS } from './dependencias-de-cobros.js';
import type { DependenciasDeDeshacerCobro } from './dependencias-de-anulacion.js';

/** La nota de Bancos del cobro y cómo quedó al anularlo. */
export interface LoQuePasoEnBancos {
  movimientoId: string | null;
  cuentaBancariaId: string | null;
  anulacionEnBancos: FormaDeAnulacion | null;
  /** La fecha con que Bancos anuló la nota, que puede no ser la de la anulación del cobro; nula si no anuló ninguna. */
  fechaEnBancos: string | null;
}

/** Todo lo que cuelga de un cobro y se deshace al anularlo. */
export interface LoQueColgaDelCobro {
  aplicaciones: Array<LineaPorAnular & { cruceId: string | null }>;
  retenciones: RetencionPorDevolver[];
  ajustes: AjusteDeSaldo[];
}

export interface AnulacionDelCobro {
  cobro: CobroConSaldo;
  motivo: string;
  fecha: string;
  autorizacionId: string | null;
  /** De un recibo anulado con su venta sin caja: con qué se regresó el dinero. */
  devueltoCon?: MedioDeRegreso | undefined;
}

/**
 * Deshace un cobro (§8.4 de cartera): deja rastro, revierte Bancos, devuelve las retenciones a pendientes, anula sus
 * cruces y diferencias menores, deja sin vigencia sus aplicaciones y avisa a Libro de ventas de los cargos que quedaron
 * sin movimientos.
 */
export class DeshacerElCobro {
  constructor(private readonly dependencias: DependenciasDeDeshacerCobro) {}

  async cargar(cobroId: string): Promise<LoQueColgaDelCobro> {
    const { anulaciones, ajustes } = this.dependencias;
    return {
      aplicaciones: await anulaciones.aplicacionesVigentes(cobroId),
      retenciones: await anulaciones.retencionesVigentes(cobroId),
      ajustes: await ajustes.vigentesDelCobro(cobroId),
    };
  }

  /** @returns los eventos de los ajustes anulados y lo que pasó en Bancos, para publicarlos con el del cobro. */
  async ejecutar(
    operador: Operador,
    anulacion: AnulacionDelCobro,
    colgado: LoQueColgaDelCobro,
  ): Promise<{ eventos: EventoDominio[]; enBancos: LoQuePasoEnBancos }> {
    await this.auditar(anulacion, colgado);
    const enBancos = await this.revertirBancos(operador, anulacion);
    await this.devolverRetenciones(operador, colgado.retenciones);
    await this.anularCruces(operador, anulacion.motivo, colgado);
    const eventos: EventoDominio[] = [];
    for (const ajuste of colgado.ajustes) {
      const piezas = { motivo: anulacion.motivo, fecha: anulacion.fecha, ajuste };
      eventos.push(await anularElAjuste(this.dependencias, operador, piezas));
    }
    await this.dependencias.anulaciones.anular(anulacion.cobro.id, {
      fecha: anulacion.fecha,
      anuladoPor: operador.usuarioId,
      motivo: anulacion.motivo,
      autorizacionId: anulacion.autorizacionId,
    });
    await this.soltarCargos(operador, colgado);
    return { eventos, enBancos };
  }

  private async auditar(anulacion: AnulacionDelCobro, colgado: LoQueColgaDelCobro): Promise<void> {
    const { cobro, motivo, autorizacionId } = anulacion;
    const { lecturas, auditoria } = this.dependencias;
    const fila = await lecturas.buscar(cobro.id);
    const lineas = (filas: readonly LineaPorAnular[]) =>
      filas.map(({ cargoId, montoCentavos }) => ({ cargoId, monto: deCentavos(montoCentavos) }));
    await auditoria.registrar({
      recurso: RECURSO_DE_COBROS,
      registroId: cobro.id,
      accion: 'anular',
      anterior: {
        ...datosDeCobroDto(fila!.cobro),
        causa: 'anulacion',
        autorizacionId,
        aplicaciones: lineas(colgado.aplicaciones),
        retenciones: lineas(colgado.retenciones),
        ajustes: colgado.ajustes.map(ajusteDto),
      },
      motivo,
    });
  }

  /** Solo se anula la nota que creó el cobro; la que se ligó sigue en Bancos. */
  private async revertirBancos(
    operador: Operador,
    { cobro, motivo, fecha }: AnulacionDelCobro,
  ): Promise<LoQuePasoEnBancos> {
    const { movimientoId } = cobro;
    const sinAnular = { movimientoId, anulacionEnBancos: null, fechaEnBancos: null };
    if (movimientoId === null) return { ...sinAnular, cuentaBancariaId: null };
    const cuentaBancariaId = await this.dependencias.cuentasDeBancos.cuentaDe(movimientoId);
    if (cobro.forma !== 'deposito') return { ...sinAnular, cuentaBancariaId };
    const anulacion = { documentoId: cobro.id, movimientoId, motivo, fecha };
    const enBancos = await this.dependencias.banco.anular(operador, anulacion);
    return { movimientoId, cuentaBancariaId, anulacionEnBancos: enBancos.forma, fechaEnBancos: enBancos.fecha };
  }

  private async devolverRetenciones(operador: Operador, retenciones: readonly RetencionPorDevolver[]): Promise<void> {
    for (const { retencionRecibidaId } of retenciones) {
      await this.dependencias.retenciones.marcarDescontada(operador, {
        retencionId: retencionRecibidaId,
        cobroId: null,
        fecha: null,
      });
    }
  }

  private async anularCruces(operador: Operador, motivo: string, colgado: LoQueColgaDelCobro): Promise<void> {
    for (const { cruceId } of colgado.aplicaciones) {
      if (cruceId) await anularElCruce(this.dependencias, operador, { cruceId, motivo });
    }
  }

  private async soltarCargos(operador: Operador, colgado: LoQueColgaDelCobro): Promise<void> {
    const cargos = new Set([...colgado.aplicaciones, ...colgado.retenciones].map(({ cargoId }) => cargoId));
    for (const cargoId of [...cargos].sort()) await soltarCargo(this.dependencias, operador, cargoId);
  }
}
