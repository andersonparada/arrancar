import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { terminaElDescuento, validarAbono, type AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import { AbonoConBancosActivo, AbonoInvalido, DescuentoNoSeAbona } from '../../../dominio/abonos/errores-de-abono.js';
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

/** El descuento debe verlo quien abona, ser condonable y estar vigente. */
function exigirQueSeAbona(antes: DescuentoDto, vista: VistaDeDescuentos): number {
  if (!esVisible(antes, vista)) throw new RecursoNoEncontrado('El descuento');
  if (!esCondonable(antes.clase) || antes.estado !== 'vigente' || antes.saldo === null) throw new DescuentoNoSeAbona();
  return aCentavos(antes.saldo);
}

export class RegistrarAbono {
  constructor(private readonly dependencias: DependenciasDeAbonos) {}

  /**
   * Registra lo que el trabajador devuelve de un anticipo o de una deuda con el patrono, en efectivo y sin Bancos
   * (`docs/modulos/diseno-planilla.md` §37.4). Baja el saldo; si lo deja en cero, el descuento termina («Saldo pagado con
   * abono») sin condonar nada. Como el descuento cambia, una planilla ya calculada que lo tomó debe volver a calcularse.
   * Queda en la auditoría como `crear` del descuento, con el abono y el saldo antes y después. Con
   * `planilla.anticipos.separacion_de_funciones`, quien registró o pagó el descuento no recibe el abono en efectivo
   * (`bloquear`) o lo hace con un aviso y la entrada `autorizar` (`avisar`).
   * @throws MontosSinPermiso, AbonaQuienRegistroOPago, RecursoNoEncontrado, DescuentoNoSeAbona, AbonoConBancosActivo, AbonoInvalido,
   *   AbonoExcedeElSaldo, FechaDePagoInvalida y PeriodoContableCerrado.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, datos));
  }

  private async registrar(operador: Operador, { descuentoId, solicitud, vista }: Datos) {
    const { descuentos, consultas, abonos, bancos } = this.dependencias;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const antes = await consultas.obtener(descuentoId);
    const saldo = exigirQueSeAbona(antes, vista);
    if (await bancos.estaActivo(operador)) throw new AbonoConBancosActivo();
    const abono = await this.armar(operador, { descuentoId, solicitud, saldo });
    const conflicto = conflictoAlAbonar(antes, operador.usuarioId);
    const advertencias = await aplicarSeparacionDelAbono(this.dependencias, {
      operador,
      descuentoId,
      conflicto,
      motivo: abono.motivo,
    });
    const { empresaId, localidadId, grupoDePagoId } = descuento.instantanea();
    await abonos.agregar(abono, { empresaId: empresaId.valor, localidadId, grupoDePagoId });
    if (abono.terminoElDescuento) descuento.terminar(MOTIVO_DEL_CIERRE, { causa: 'abono', abonoId: abono.id });
    await descuentos.guardar(descuento);
    await this.dejarRastro(abono, { antes, saldo });
    return { ...aAbonoDto(abono), advertencias };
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
  private async armar(
    operador: Operador,
    datos: { descuentoId: string; solicitud: SolicitudDeAbono; saldo: number },
  ): Promise<AbonoRegistrado> {
    const { solicitud, saldo } = datos;
    const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
    const { recibidoPor, motivo } = solicitud;
    const revisado = validarAbono({ montoCentavos: montoDelAbono(solicitud.monto), fecha, recibidoPor, motivo }, saldo);
    return {
      ...revisado,
      id: Identificador.nuevo().valor,
      descuentoId: datos.descuentoId,
      tipo: 'abono',
      forma: 'efectivo',
      terminoElDescuento: terminaElDescuento(revisado.montoCentavos, saldo),
      estado: 'vigente',
      fechaDeAnulacion: null,
      motivoDeAnulacion: null,
      registradoPor: operador.usuarioId,
    };
  }
}
