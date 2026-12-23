import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import { ajusteDto } from '../../dto/ajuste.dto.js';
import { datosDeCobroDto } from '../../dto/cobro.dto.js';
import type { LineaPorAnular, RetencionPorDevolver } from '../../puertos/puertos-de-anulacion.js';
import type { AjusteDeSaldo } from '../../../dominio/ajuste-de-saldo.js';
import { anularElAjuste } from '../ajustes/anular-el-ajuste.js';
import { RECURSO_DE_CRUCES } from '../saldo-a-favor/dependencias-de-saldo-a-favor.js';
import { soltarCargo } from '../saldo-a-favor/soltar-cargo.js';
import { RECURSO_DE_COBROS } from './dependencias-de-cobros.js';
import type { DependenciasDeDeshacerCobro } from './dependencias-de-anulacion.js';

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

  /** @returns los eventos de los ajustes anulados, para publicarlos con el del cobro. */
  async ejecutar(
    operador: Operador,
    anulacion: AnulacionDelCobro,
    colgado: LoQueColgaDelCobro,
  ): Promise<EventoDominio[]> {
    await this.auditar(anulacion, colgado);
    await this.revertirBancos(operador, anulacion);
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
    return eventos;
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

  private async revertirBancos(operador: Operador, { cobro, motivo, fecha }: AnulacionDelCobro): Promise<void> {
    if (cobro.forma !== 'deposito' || cobro.movimientoId === null) return;
    const anulacion = { documentoId: cobro.id, movimientoId: cobro.movimientoId, motivo, fecha };
    await this.dependencias.banco.anular(operador, anulacion);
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
    const { cruces, auditoria } = this.dependencias;
    for (const { cruceId } of colgado.aplicaciones) {
      const cruce = cruceId ? await cruces.buscar(cruceId) : null;
      if (cruce?.estado !== 'vigente') continue;
      const { montoCentavos, ...datos } = cruce;
      await auditoria.registrar({
        recurso: RECURSO_DE_CRUCES,
        registroId: cruce.id,
        accion: 'anular',
        anterior: { ...datos, monto: deCentavos(montoCentavos) },
        motivo,
      });
      await cruces.anular(cruce.id, { anuladoPor: operador.usuarioId, motivo });
    }
  }

  private async soltarCargos(operador: Operador, colgado: LoQueColgaDelCobro): Promise<void> {
    const cargos = new Set([...colgado.aplicaciones, ...colgado.retenciones].map(({ cargoId }) => cargoId));
    for (const cargoId of [...cargos].sort()) await soltarCargo(this.dependencias, operador, cargoId);
  }
}
