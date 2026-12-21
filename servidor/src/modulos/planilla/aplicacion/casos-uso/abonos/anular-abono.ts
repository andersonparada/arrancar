import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AbonoDeDescuentoCerrado, AbonoInvalido, AbonoYaAnulado } from '../../../dominio/abonos/errores-de-abono.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { aAbonoDto } from '../../dto/abono.dto.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import {
  descuentoBloqueado,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
} from '../descuentos/dependencias-de-descuentos.js';
import type { DependenciasDeAbonos } from './dependencias-de-abonos.js';

type Datos = { descuentoId: string; abonoId: string; motivo: string; vista: VistaDeDescuentos };

export class AnularAbono {
  constructor(private readonly dependencias: DependenciasDeAbonos) {}

  /**
   * Anula un abono vigente, con su motivo: el saldo del descuento vuelve a subir. Si ese abono había terminado el
   * descuento, lo reabre en la misma transacción. Queda en la auditoría como `anular` (y `reabrir` si lo reabre), con el
   * abono como estaba. Como el descuento cambia, una planilla calculada debe volver a calcularse.
   * @throws AbonoInvalido si falta el motivo; MontosSinPermiso, RecursoNoEncontrado, AbonoYaAnulado, AbonoDeDescuentoCerrado y PeriodoContableCerrado.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new AbonoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, { ...datos, motivo }));
  }

  private async anular(operador: Operador, datos: Datos) {
    const { descuentos, consultas, abonos, auditoria } = this.dependencias;
    const { descuentoId, abonoId, motivo } = datos;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const abono = await abonos.bloquear(abonoId);
    if (abono === null || abono.descuentoId !== descuentoId) throw new RecursoNoEncontrado('El abono');
    if (abono.estado === 'anulado') throw new AbonoYaAnulado();
    const antes = await consultas.obtener(descuentoId);
    const reabre = await this.debeReabrir(operador, descuento);
    if (reabre) await this.reabrir(descuento);
    const fecha = await fechaDeOperacion(this.dependencias, operador, null);
    await abonos.anular(abonoId, { fecha, motivo });
    await descuentos.guardar(descuento);
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: descuentoId };
    await auditoria.registrar({
      ...entrada,
      accion: 'anular',
      anterior: { abono: aAbonoDto(abono), saldo: antes.saldo },
      motivo,
    });
    if (reabre) await auditoria.registrar({ ...entrada, accion: 'reabrir', anterior: antes, motivo });
    const anulado = aAbonoDto({ ...abono, estado: 'anulado', fechaDeAnulacion: fecha, motivoDeAnulacion: motivo });
    return { ...anulado, advertencias: reabre ? [avisoDeReapertura(await consultas.obtener(descuentoId))] : [] };
  }

  /**
   * Anular un abono nunca deja saldo positivo en un descuento cerrado sin pasar por un camino registrado (§37.13): vigente,
   * no se reabre; terminado por una planilla, se reabre o se rechaza según la configuración; terminado por un abono, se
   * reabre; en cualquier otro cierre (condonación, anulado, finiquito) no se anula.
   */
  private async debeReabrir(operador: Operador, descuento: DescuentoProgramado): Promise<boolean> {
    const { estado, id } = descuento.instantanea();
    if (estado === 'vigente') return false;
    if (estado !== 'terminado') throw new AbonoDeDescuentoCerrado();
    if (await this.dependencias.consultas.cubiertoPorPlanilla(id.valor)) {
      const decision = await this.dependencias.politicas.anularAbonoDeDescuentoCubierto(operador);
      if (decision === 'rechazar') throw new AbonoDeDescuentoCerrado();
      return true;
    }
    const abonos = await this.dependencias.abonos.listarDe(id.valor);
    if (abonos.some((a) => a.estado === 'vigente' && a.terminoElDescuento)) return true;
    throw new AbonoDeDescuentoCerrado();
  }

  private async reabrir(descuento: DescuentoProgramado): Promise<void> {
    descuento.reabrir();
    await this.dependencias.descuentos.guardar(descuento);
  }
}

function avisoDeReapertura(descuento: DescuentoDto): AvisoDePago {
  return {
    codigo: 'descuento_reabierto',
    detalle: `El descuento vuelve a cobrarse: el saldo de Q${descuento.saldo ?? '0.00'} se descontará en las próximas planillas`,
  };
}
