import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { terminaElDescuento, validarAbono, type AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import {
  AbonoInvalido,
  AbonoSinCuentaDeDeposito,
  DescuentoNoSeAbona,
} from '../../../dominio/abonos/errores-de-abono.js';
import { conflictoAlAbonar } from '../../../dominio/abonos/separacion-de-funciones-del-abono.js';
import { esCondonable } from '../../../dominio/datos-de-descuento.js';
import { aAbonoDto, type SolicitudDeAbono } from '../../dto/abono.dto.js';
import { esVisible, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  descuentoBloqueado,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
} from '../descuentos/dependencias-de-descuentos.js';
import type { DependenciasDeAbonos } from './dependencias-de-abonos.js';
import { publicarAbonoRegistrado } from './eventos-de-abonos.js';
import { aplicarSeparacionDelAbono } from './separacion-del-abono.js';

const MOTIVO_DEL_CIERRE = 'Saldo pagado con abono';

type Datos = { descuentoId: string; solicitud: SolicitudDeAbono; vista: VistaDeDescuentos };

/** El monto del abono: un número positivo con hasta dos decimales. @throws AbonoInvalido */
function montoDelAbono(texto: string): number {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(texto.trim()) || aCentavos(texto) <= 0) {
    throw new AbonoInvalido('Escriba el abono como un número mayor que cero, con hasta dos decimales.');
  }
  return aCentavos(texto);
}

interface AbonoPorRevisar {
  descuentoId: string;
  solicitud: SolicitudDeAbono;
  saldo: number;
  deposito: boolean;
  /** Con un reintegro por pagar el descuento no se cierra, aunque el saldo quede en cero. */
  debeReintegros: boolean;
}

/** El descuento debe verlo quien abona, ser condonable y estar vigente. */
function exigirQueSeAbona(antes: DescuentoDto, vista: VistaDeDescuentos): number {
  if (!esVisible(antes, vista)) throw new RecursoNoEncontrado('El descuento');
  if (!esCondonable(antes.clase) || antes.estado !== 'vigente' || antes.saldo === null) throw new DescuentoNoSeAbona();
  return aCentavos(antes.saldo);
}

export class RegistrarAbono {
  constructor(private readonly dependencias: DependenciasDeAbonos) {}

  /**
   * Registra lo que el trabajador devuelve de un anticipo o de una deuda con el patrono (`docs/modulos/diseno-planilla.md`
   * §37.4). Sin Bancos, en efectivo con quien lo recibió; con Bancos activo, por un depósito de la cuenta elegida (nota de
   * crédito con el concepto `cobro_a_trabajador`, con la fecha del recibido). Baja el saldo; si lo deja en cero, el descuento
   * termina («Saldo pagado con abono») sin condonar nada. Como el descuento cambia, una planilla ya calculada que lo tomó debe
   * volver a calcularse. Queda en la auditoría como `crear` del descuento y publica `planilla.abono_registrado`, con la única
   * partida del abono. Con `planilla.anticipos.separacion_de_funciones`, quien registró o pagó el descuento no recibe el abono
   * en efectivo (`bloquear`) o lo hace con un aviso y la entrada `autorizar` (`avisar`).
   * @throws MontosSinPermiso, AbonaQuienRegistroOPago, RecursoNoEncontrado, DescuentoNoSeAbona, AbonoSinCuentaDeDeposito,
   *   AbonoInvalido, AbonoExcedeElSaldo, FechaDePagoInvalida y PeriodoContableCerrado.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, datos));
  }

  private async registrar(operador: Operador, { descuentoId, solicitud, vista }: Datos) {
    const { descuentos, consultas, abonos } = this.dependencias;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const antes = await consultas.obtener(descuentoId);
    const saldo = exigirQueSeAbona(antes, vista);
    const deposito = await this.dependencias.bancos.estaActivo(operador);
    const revisado = await this.revisar(operador, {
      descuentoId,
      solicitud,
      saldo,
      deposito,
      debeReintegros: aCentavos(antes.reintegradoPorPagar ?? '0') > 0,
    });
    const advertencias = deposito ? [] : await this.separar(operador, { antes, descuentoId, motivo: revisado.motivo });
    const movimientoId = deposito ? await this.depositar(operador, { antes, solicitud, abono: revisado }) : null;
    const abono = { ...revisado, movimientoId };
    const { empresaId, localidadId, grupoDePagoId } = descuento.instantanea();
    await abonos.agregar(abono, { empresaId: empresaId.valor, localidadId, grupoDePagoId });
    if (abono.terminoElDescuento) descuento.terminar(MOTIVO_DEL_CIERRE, { causa: 'abono', abonoId: abono.id });
    await descuentos.guardar(descuento);
    await this.dejarRastro(abono, { antes, saldo });
    await publicarAbonoRegistrado(this.dependencias, { operador, descuento: antes, movimiento: abono });
    return { ...aAbonoDto(abono), advertencias };
  }

  private separar(operador: Operador, datos: { antes: DescuentoDto; descuentoId: string; motivo: string }) {
    const conflicto = conflictoAlAbonar(datos.antes, operador.usuarioId);
    return aplicarSeparacionDelAbono(this.dependencias, { operador, conflicto, ...datos });
  }

  /** La nota de crédito de Bancos con lo depositado, a nombre del trabajador y con el abono como origen. */
  private async depositar(
    operador: Operador,
    datos: { antes: DescuentoDto; solicitud: SolicitudDeAbono; abono: AbonoRegistrado },
  ): Promise<string> {
    const { antes, solicitud, abono } = datos;
    const { bancos, consultas } = this.dependencias;
    const beneficiario = await consultas.nombreDelTrabajador(antes.trabajadorId);
    if (beneficiario === null) throw new RecursoNoEncontrado('El trabajador');
    const nota = await bancos.registrarNota(operador, {
      tipo: 'credito',
      cuentaBancariaId: solicitud.cuentaBancariaId!,
      documentoId: abono.id,
      fecha: abono.fecha,
      montoCentavos: abono.montoCentavos,
      beneficiario,
      conceptos: [{ claveDeSistema: 'cobro_a_trabajador', montoCentavos: abono.montoCentavos }],
      ...(solicitud.referencia ? { referencia: solicitud.referencia } : {}),
    });
    return nota.movimientoId;
  }

  /** `crear` del descuento, con el abono y el saldo antes y después. */
  private async dejarRastro(abono: AbonoRegistrado, datos: { antes: DescuentoDto; saldo: number }): Promise<void> {
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: abono.descuentoId,
      accion: 'crear',
      anterior: {
        abono: aAbonoDto(abono),
        saldoAntes: datos.antes.saldo,
        saldoDespues: deCentavos(datos.saldo - abono.montoCentavos),
      },
    });
  }

  /** El abono revisado: lo escrito, con la fecha de hoy si falta, y si deja el saldo en cero. */
  private async revisar(operador: Operador, datos: AbonoPorRevisar): Promise<AbonoRegistrado> {
    const { solicitud, saldo, deposito } = datos;
    if (deposito && !solicitud.cuentaBancariaId) throw new AbonoSinCuentaDeDeposito();
    const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
    const { recibidoPor = null, motivo } = solicitud;
    const forma = deposito ? 'deposito' : 'efectivo';
    const monto = montoDelAbono(solicitud.monto);
    const revisado = validarAbono({ montoCentavos: monto, fecha, forma, recibidoPor, motivo }, saldo);
    return {
      ...revisado,
      id: Identificador.nuevo().valor,
      descuentoId: datos.descuentoId,
      tipo: 'abono',
      movimientoId: null,
      novedadId: null,
      terminoElDescuento: !datos.debeReintegros && terminaElDescuento(revisado.montoCentavos, saldo),
      estado: 'vigente',
      fechaDeAnulacion: null,
      motivoDeAnulacion: null,
      registradoPor: operador.usuarioId,
    };
  }
}
