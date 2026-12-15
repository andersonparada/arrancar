import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AnticipoNoEstaPorPagar, QuienRegistroNoPagaElAnticipo } from '../../../dominio/errores-de-descuento.js';
import {
  proyectarDescuento,
  type DatosDePagoDeAnticipo,
  type DescuentoDto,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { publicarAnticipoPagado } from './eventos-de-anticipos.js';
import { PagadorDeAnticipos } from './pagador-de-anticipos.js';
import type { DependenciasDeAnticipos } from './registrar-anticipo.js';
import { descuentoExistente, exigirPermisosDeEscritura, RECURSO_DE_DESCUENTOS } from './dependencias-de-descuentos.js';

type Datos = { descuentoId: string; pago: DatosDePagoDeAnticipo; vista: VistaDeDescuentos };

export class PagarAnticipo {
  constructor(private readonly dependencias: DependenciasDeAnticipos) {}

  /**
   * Paga un anticipo que quedó «por pagar» (porque Bancos aplica su aprobación o la separación de funciones es
   * `bloquear`): lo paga una persona distinta de quien lo registró, con una nota de débito, un cheque no negociable o
   * efectivo sin banco. Desde ese momento se descuenta. Queda en la auditoría (`pagar`) y publica `planilla.anticipo_pagado`.
   * @throws MontosSinPermiso, RecursoNoEncontrado, AnticipoNoEstaPorPagar, QuienRegistroNoPagaElAnticipo,
   *   AnticipoInvalido, RequiereBancos, PagoSinBancoConBancosActivo, FechaDePagoInvalida y lo que rechace Bancos.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.pagar(operador, datos));
  }

  private async pagar(operador: Operador, datos: Datos) {
    const { descuentos, consultas, auditoria, eventos } = this.dependencias;
    const descuento = await descuentoExistente(descuentos, datos.descuentoId);
    const antes = await consultas.obtener(datos.descuentoId);
    if (antes.estado !== 'por_pagar') throw new AnticipoNoEstaPorPagar();
    if (antes.registradoPor === operador.usuarioId) throw new QuienRegistroNoPagaElAnticipo();
    const montoCentavos = aCentavos(antes.montoTotal ?? '0');
    const pagado = await this.sacarElDinero(operador, { datos, antes, montoCentavos });
    descuento.pagar(pagado.pago);
    await descuentos.guardar(descuento);
    const creado = await consultas.obtener(antes.id);
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: antes.id,
      accion: 'pagar',
      anterior: antes,
    });
    await publicarAnticipoPagado(eventos, { operador, creado, pagado, montoCentavos });
    const { avisos, advertencias } = pagado;
    return { descuento: proyectarDescuento(creado, datos.vista), avisos, advertencias };
  }

  private async sacarElDinero(operador: Operador, datos: { datos: Datos; antes: DescuentoDto; montoCentavos: number }) {
    const { bancos, consultas } = this.dependencias;
    const fecha = await fechaDeOperacion(this.dependencias, operador, datos.datos.pago.fecha);
    const solicitud = { ...datos.datos.pago, trabajadorId: datos.antes.trabajadorId };
    const orden = { solicitud, monto: datos.montoCentavos, fecha, documentoId: datos.antes.id };
    return new PagadorDeAnticipos(bancos, consultas).pagar(operador, orden);
  }
}
