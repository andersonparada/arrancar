import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import { ReintegroInvalido } from '../../../dominio/abonos/errores-de-abono.js';
import { validarReintegro } from '../../../dominio/abonos/reintegro.js';
import { maximoDe } from './maximo-del-descuento.js';
import { ajustarElCierre } from './ajustar-el-cierre.js';
import { autorizacionDelReintegro } from './devolucion-de-embargo.js';
import { aAbonoDto } from '../../dto/abono.dto.js';
import { esVisible, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { SolicitudDeReintegro } from '../../dto/reintegro.dto.js';
import {
  descuentoBloqueado,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
} from '../descuentos/dependencias-de-descuentos.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { publicarReintegroRegistrado } from './eventos-de-abonos.js';
import { pagarElReintegro } from './pago-del-reintegro.js';
import { dejarRastroDeQuienPaga } from './rastro-de-quien-paga.js';
import { avisosDeFecha } from './avisos-de-fecha-del-reintegro.js';

type Datos = {
  descuentoId: string;
  solicitud: SolicitudDeReintegro;
  vista: VistaDeDescuentos;
  puedePagar?: boolean;
};

/** El monto: un número positivo con hasta dos decimales. @throws ReintegroInvalido */
function montoDelReintegro(texto: string): number {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(texto.trim()) || aCentavos(texto) <= 0) {
    throw new ReintegroInvalido('Escriba el reintegro como un número mayor que cero, con hasta dos decimales.');
  }
  return aCentavos(texto);
}

type DatosDelReintegro = Pick<
  AbonoRegistrado,
  | 'id'
  | 'descuentoId'
  | 'autorizacionId'
  | 'fecha'
  | 'montoCentavos'
  | 'motivo'
  | 'forma'
  | 'movimientoId'
  | 'novedadId'
> & { recibidoPor?: string };

const reintegroNuevo = (operador: Operador, datos: DatosDelReintegro): AbonoRegistrado => ({
  ...datos,
  tipo: 'reintegro',
  recibidoPor: datos.recibidoPor ?? null,
  terminoElDescuento: false,
  estado: 'vigente',
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  registradoPor: operador.usuarioId,
});

/** El que sale por Bancos queda con quién lo pagó y cuándo; el que espera, «por pagar». */
function conSuPago(abono: AbonoRegistrado, { usuarioId }: Operador): AbonoRegistrado {
  if (abono.forma === 'por_banco') return { ...abono, estado: 'por_pagar' };
  if (abono.forma === 'en_planilla') return abono;
  return { ...abono, pagadoPor: usuarioId, fechaDePago: abono.fecha };
}

interface ReintegroArmado {
  abono: AbonoRegistrado;
  avisos: string[];
  registraYPaga: boolean;
  numeroDeCheque: number | undefined;
}

export class RegistrarReintegro {
  constructor(private readonly dependencias: DependenciasDeReintegros) {}

  /**
   * Devuelve al trabajador lo que se le descontó de más de un descuento (§37.4). Lo retenido de un embargo solo sale con
   * una devolución autorizada por otra persona y por su monto (§43.7): con la siguiente planilla, por Bancos (cheque o
   * transferencia, §43.18) o, a quien ya no trabaja y sin Bancos, en efectivo. No es un descuento negativo ni salario: sube
   * el saldo y nunca devuelve la cuota del IGSS ni el ISR. Queda en la auditoría como `pagar` del descuento y publica
   * `planilla.reintegro_registrado`.
   * @throws MontosSinPermiso, RecursoNoEncontrado (también un embargo sin ver embargos), ReintegroInvalido,
   *   ReintegroExcedeLoDescontado, ReintegroSinMedio,
   *   ReintegroRequiereAprobacion, ReintegroSinAprobacionPendiente, FechaDePagoInvalida, lo de `elegirDevolucion`, PeriodoContableCerrado y lo que rechace Bancos.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, datos));
  }

  private async registrar(operador: Operador, { descuentoId, solicitud, vista, puedePagar }: Datos) {
    const { descuentos, consultas, abonos } = this.dependencias;
    await this.dependencias.devoluciones.bloquear(descuentoId);
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const antes = await consultas.obtener(descuentoId);
    if (!esVisible(antes, vista)) throw new RecursoNoEncontrado('El descuento');
    const { abono, ...hecho } = await this.armar(operador, { antes, solicitud, puedePagar });
    const { empresaId, localidadId, grupoDePagoId } = descuento.instantanea();
    await abonos.agregar(abono, { empresaId: empresaId.valor, localidadId, grupoDePagoId });
    if (abono.novedadId !== null) await this.dependencias.novedadesDeDescuentos.ubicar(operador, antes.trabajadorId);
    await descuentos.guardar(descuento);
    await ajustarElCierre(this.dependencias, antes);
    await this.dejarRastro(abono, antes);
    if (abono.estado === 'vigente') {
      await publicarReintegroRegistrado(this.dependencias, { operador, descuento: antes, movimiento: abono });
    }
    const advertencias = await this.advertenciasDe(operador, { abono, ...hecho });
    return {
      ...aAbonoDto(abono),
      numeroDeCheque: hecho.numeroDeCheque,
      pendienteDePago: abono.forma === 'en_planilla' || abono.estado === 'por_pagar',
      advertencias,
    };
  }

  /** El reintegro revisado y ya pagado (o puesto en la planilla). */
  private async armar(
    operador: Operador,
    datos: { antes: DescuentoDto; solicitud: SolicitudDeReintegro; puedePagar: boolean | undefined },
  ): Promise<ReintegroArmado> {
    const { antes, solicitud } = datos;
    const montoCentavos = montoDelReintegro(solicitud.monto);
    const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
    const conAutorizacion = { antes, montoCentavos, fecha };
    const autorizacionId = await autorizacionDelReintegro(this.dependencias, operador, conAutorizacion);
    // El máximo de un embargo es lo autorizado, ya revisado; el de lo demás, lo descontado.
    const motivo = validarReintegro(
      { montoCentavos, fecha, motivo: solicitud.motivo, condonado: antes.condonado },
      autorizacionId ? montoCentavos : maximoDe(antes),
    );
    const reintegroId = Identificador.nuevo().valor;
    const pedido = { antes, solicitud, reintegroId, montoCentavos, fecha, puedePagar: datos.puedePagar ?? false };
    const hecho = await pagarElReintegro(this.dependencias, operador, pedido);
    const { avisos, registraYPaga = false, numeroDeCheque, ...pago } = hecho;
    const delDescuento = { id: reintegroId, descuentoId: antes.id, autorizacionId };
    const datosDelAbono = { ...pago, ...delDescuento, fecha, montoCentavos, motivo };
    const abono = conSuPago(reintegroNuevo(operador, datosDelAbono), operador);
    return { abono, avisos, registraYPaga, numeroDeCheque };
  }

  private async advertenciasDe(
    operador: Operador,
    { abono, avisos, registraYPaga }: { abono: AbonoRegistrado; avisos: string[]; registraYPaga: boolean },
  ): Promise<AvisoDePago[]> {
    const { auditoria, retenciones } = this.dependencias;
    const separacion = registraYPaga ? [await dejarRastroDeQuienPaga(auditoria, { operador, abono })] : [];
    const deBancos = avisos.map((detalle) => ({ codigo: 'aviso_de_bancos', detalle }));
    return [...separacion, ...deBancos, ...(await avisosDeFecha(retenciones, abono))];
  }

  private async dejarRastro(abono: AbonoRegistrado, antes: DescuentoDto): Promise<void> {
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: abono.descuentoId,
      accion: 'pagar',
      anterior: { reintegro: aAbonoDto(abono), saldoAntes: antes.saldo },
    });
  }
}
