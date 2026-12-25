import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { RetencionDesaplicada } from '../../../dominio/cobros/eventos-de-cobros.js';
import { CobroNoVigente } from '../../../dominio/errores-de-saldos.js';
import { RetencionNoVigente, UltimaRetencionDeSuRecibo } from '../../../dominio/errores-de-retenciones-del-cobro.js';
import type { CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import { anularElAjuste } from '../../apoyo/ajustes/anular-el-ajuste.js';
import { avisosDeLaRetencionQuitada } from '../../apoyo/cobros/avisos-de-la-retencion-quitada.js';
import type { DependenciasDeQuitarRetencion } from '../../apoyo/cobros/dependencias-de-quitar-retencion.js';
import { detalleDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import { impuestoDeLaRegla } from '../../apoyo/cobros/retenciones-del-evento.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { documentoBloqueado } from '../../apoyo/documentos/dependencias-de-documentos.js';
import { soltarCargo } from '../../apoyo/saldo-a-favor/soltar-cargo.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';
import type { RetencionPorDevolver } from '../../puertos/puertos-de-anulacion.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export const RECURSO_DE_RETENCIONES_APLICADAS = 'cuentas-por-cobrar.retenciones-aplicadas';

export interface PeticionParaQuitarRetencion {
  retencionAplicadaId: string;
  motivo: string;
}

interface Retiro {
  cobro: CobroConSaldo;
  retencion: RetencionPorDevolver;
  motivo: string;
  fecha: string;
}

type RetiroConImpuesto = Retiro & { impuesto: 'iva' | 'isr' };

/**
 * Quita una retención ya aplicada de un recibo vigente o rechazado: la factura vuelve a deber ese monto desde hoy, la
 * retención queda pendiente en Libro de ventas y se anula la diferencia menor que ese recibo perdonó en la misma
 * factura. El recibo entregado no cambia. No pide segunda persona: no sale dinero.
 */
export class QuitarRetencionDeCobro extends CasoDeUsoConFuncion<PeticionParaQuitarRetencion, CobroConDetalleDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeQuitarRetencion) {
    super(dependencias.guardia);
  }

  /** @throws MotivoInvalido, RecursoNoEncontrado, CobroNoVigente, RetencionNoVigente, UltimaRetencionDeSuRecibo,
   * FechaAnteriorAlInicio */
  protected async correr(operador: Operador, pedido: PeticionParaQuitarRetencion): Promise<CobroConDetalleDto> {
    const motivo = motivoValido(pedido.motivo);
    const { cobro, retencion } = await this.bloqueada(pedido.retencionAplicadaId);
    const fecha = await this.dependencias.reloj.hoy(operador);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, reabreSaldo: true });
    const retiro = { cobro, retencion, motivo, fecha };
    const { regla } = await this.leida(retiro);
    await this.auditar(retiro);
    await this.dependencias.aplicadas.desactivar(retencion.id);
    const { mesDeclarado } = await this.dependencias.retenciones.marcarDescontada(operador, {
      retencionId: retencion.retencionRecibidaId,
      cobroId: null,
      fecha: null,
    });
    const diferencias = await this.anularDiferencias(operador, retiro);
    await this.publicar(operador, { ...retiro, impuesto: impuestoDeLaRegla(regla) }, diferencias);
    await soltarCargo(this.dependencias, operador, retencion.cargoId);
    return detalleDelCobro(this.dependencias.lecturas, cobro.id, avisosDeLaRetencionQuitada(regla, mesDeclarado));
  }

  /** La retención con su recibo y su cargo bloqueados; se lee después de bloquear, por si otra petición la quitó. */
  private async bloqueada(id: string): Promise<{ cobro: CobroConSaldo; retencion: RetencionPorDevolver }> {
    const { aplicadas, saldos, anulaciones, documentos } = this.dependencias;
    const cobroId = await aplicadas.cobroDe(id);
    const cobro = cobroId ? await saldos.bloquear(cobroId) : null;
    if (!cobro) throw new RecursoNoEncontrado('La retención');
    if (cobro.estado === 'anulado') throw new CobroNoVigente();
    const vigentes = await anulaciones.retencionesVigentes(cobro.id);
    const retencion = vigentes.find((linea) => linea.id === id);
    if (!retencion) throw new RetencionNoVigente();
    if (cobro.forma === 'solo_retenciones' && vigentes.length === 1) throw new UltimaRetencionDeSuRecibo();
    await documentoBloqueado(documentos, retencion.cargoId);
    return { cobro, retencion };
  }

  private async leida({ cobro, retencion }: Retiro) {
    const lineas = await this.dependencias.lecturas.retencionesDe(cobro.id);
    return lineas.find(({ id }) => id === retencion.id)!;
  }

  private async auditar({ cobro, retencion, motivo }: Retiro): Promise<void> {
    const { montoCentavos, ...datos } = retencion;
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_RETENCIONES_APLICADAS,
      registroId: retencion.id,
      accion: 'quitar',
      anterior: { ...datos, cobroId: cobro.id, monto: deCentavos(montoCentavos) },
      motivo,
    });
  }

  private async anularDiferencias(operador: Operador, retiro: Retiro): Promise<EventoDominio[]> {
    const { cobro, retencion, motivo, fecha } = retiro;
    const delCobro = await this.dependencias.ajustes.vigentesDelCobro(cobro.id);
    const eventos: EventoDominio[] = [];
    for (const ajuste of delCobro.filter(({ documentoId }) => documentoId === retencion.cargoId)) {
      eventos.push(await anularElAjuste(this.dependencias, operador, { ajuste, motivo, fecha }));
    }
    return eventos;
  }

  private async publicar(operador: Operador, retiro: RetiroConImpuesto, diferencias: EventoDominio[]): Promise<void> {
    const { cobro, retencion, fecha, impuesto } = retiro;
    const { cargoId, retencionRecibidaId, montoCentavos } = retencion;
    const desaplicada = new RetencionDesaplicada({
      empresaId: operador.empresaId,
      clienteId: cobro.clienteId,
      cobroId: cobro.id,
      cargoId,
      retencionRecibidaId,
      montoCentavos,
      fecha,
      impuesto,
    });
    await this.dependencias.publicadorEventos.publicar([desaplicada, ...diferencias]);
  }
}
