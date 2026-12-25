import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { QuienRegistroNoPagaElAnticipo } from '../../../dominio/errores-de-descuento.js';
import {
  proyectarDescuento,
  type DatosDePagoDeAnticipo,
  type DescuentoDto,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { registrarEntregaEnElActo } from './entrega-en-el-acto.js';
import { publicarAnticipoPagado } from './eventos-de-anticipos.js';
import { sacarElAnticipo, tomarLoGuardado } from './sacar-el-anticipo.js';
import { PagadorDeAnticipos } from './pagador-de-anticipos.js';
import type { DependenciasDeAnticipos } from './registrar-anticipo.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import { exigirSinAsignar, AnticipoYaNoEstaPorPagar } from './errores-de-anticipos.js';
import { descuentoBloqueado, exigirPermisosDeEscritura, RECURSO_DE_DESCUENTOS } from './dependencias-de-descuentos.js';

type Datos = {
  descuentoId: string;
  pago: DatosDePagoDeAnticipo;
  vista: VistaDeDescuentos;
  claveDeIdempotencia?: string | undefined;
};

export class PagarAnticipo {
  constructor(private readonly dependencias: DependenciasDeAnticipos) {}

  /**
   * Paga un anticipo que quedó «por pagar» (porque Bancos aplica su aprobación o la separación de funciones es
   * `bloquear`): lo paga una persona distinta de quien lo registró, con una nota de débito, un cheque no negociable o
   * efectivo sin banco. Desde ese momento se descuenta. Bloquea la fila del descuento y revisa el estado después del
   * bloqueo: dos pagos a la vez no sacan el dinero dos veces (el segundo recibe 409). Con la misma clave de
   * idempotencia, un reintento devuelve lo ya hecho. Queda en la auditoría (`pagar`) y publica `planilla.anticipo_pagado`.
   * @throws MontosSinPermiso, RecursoNoEncontrado, AnticipoYaNoEstaPorPagar, QuienRegistroNoPagaElAnticipo,
   *   AnticipoInvalido, RequiereBancos, PagoSinBancoConBancosActivo, FechaDePagoInvalida y lo que rechace Bancos.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    const identidad = {
      empresaId: operador.empresaId,
      usuarioId: operador.usuarioId,
      clave: datos.claveDeIdempotencia,
      operacion: `pagar_anticipo:${datos.descuentoId}`,
    };
    const { unidadDeTrabajo, operaciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(operaciones, identidad, () => this.pagar(operador, datos)),
    );
  }

  private async pagar(operador: Operador, datos: Datos) {
    const { descuentos, consultas, auditoria } = this.dependencias;
    const descuento = await descuentoBloqueado(descuentos, datos.descuentoId);
    const antes = await consultas.obtener(datos.descuentoId);
    if (antes.estado !== 'por_pagar') throw new AnticipoYaNoEstaPorPagar();
    await exigirSinAsignar(this.dependencias.entregas, antes.id);
    if (antes.registradoPor === operador.usuarioId) throw new QuienRegistroNoPagaElAnticipo();
    const montoCentavos = aCentavos(antes.montoTotal ?? '0');
    if (datos.pago.delDineroGuardado) await tomarLoGuardado(this.dependencias.dineroGuardado, operador);
    const pagado = await this.sacarElDinero(operador, { datos, antes, montoCentavos });
    descuento.pagar(pagado.pago);
    await descuentos.guardar(descuento);
    const creado = await consultas.obtener(antes.id);
    const entrega = { operador, creado, montoCentavos, constancia: pagado.constancia };
    await registrarEntregaEnElActo(this.dependencias.entregas, entrega);
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: antes.id, anterior: antes };
    await auditoria.registrar({ ...entrada, accion: 'pagar' });
    await publicarAnticipoPagado(this.dependencias, { operador, creado, pagado, montoCentavos });
    await this.sacarSiVieneDeLoGuardado(operador, { datos, antes, montoCentavos, fecha: pagado.pago.fecha });
    const { avisos, advertencias } = pagado;
    return { descuento: proyectarDescuento(creado, datos.vista), avisos, advertencias };
  }

  /** Va de último: si el dinero guardado no alcanza, tampoco queda el pago. */
  private async sacarSiVieneDeLoGuardado(
    operador: Operador,
    pagado: { datos: Datos; antes: DescuentoDto; montoCentavos: number; fecha: string },
  ): Promise<void> {
    if (!pagado.datos.pago.delDineroGuardado) return;
    const { antes, montoCentavos, fecha } = pagado;
    const { id: anticipoDePlanillaId, trabajadorId } = antes;
    const anticipo = { anticipoDePlanillaId, trabajadorId, montoCentavos, fecha };
    await sacarElAnticipo(this.dependencias, operador, anticipo);
  }

  private async sacarElDinero(operador: Operador, datos: { datos: Datos; antes: DescuentoDto; montoCentavos: number }) {
    const { bancos, consultas } = this.dependencias;
    const fecha = await fechaDeOperacion(this.dependencias, operador, datos.datos.pago.fecha);
    const solicitud = { ...datos.datos.pago, trabajadorId: datos.antes.trabajadorId };
    const orden = { solicitud, monto: datos.montoCentavos, fecha, documentoId: datos.antes.id };
    return new PagadorDeAnticipos(bancos, consultas, this.dependencias.bancarizacion).pagar(operador, orden);
  }
}
