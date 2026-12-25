import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { FormaDePagoDirecto } from '../../../dominio/datos-de-descuento.js';
import { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import {
  proyectarDescuento,
  type DescuentoDto,
  type SolicitudDeAnticipo,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import type { ConstanciaDeEntrega } from '../../../dominio/pagos/datos-de-pago.js';
import type { InicioContable, PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { registrarEntregaEnElActo } from './entrega-en-el-acto.js';
import type { RepositorioDeEntregas } from '../../puertos/puertos-de-entregas.js';
import { sacarElAnticipo, tomarLoGuardado } from './sacar-el-anticipo.js';
import type { DineroGuardadoDeVentas } from '../../puertos/puertos-del-dinero-guardado.js';
import { PagadorDeAnticipos, type AnticipoPagadoPor } from './pagador-de-anticipos.js';
import type { PoliticasDePagos } from '../../puertos/puertos-de-pagos.js';
import { exigirValesActivados } from './avisos-de-descuento.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import { ubicacionDelDescuento } from './ubicacion-del-descuento.js';
import { datosDeAnticipo, laCuota, montoDelAnticipo } from './datos-de-anticipo.js';
import { fechasDeLaCorreccion } from './fechas-de-la-correccion.js';
import { publicarAnticipoPagado } from './eventos-de-anticipos.js';
import {
  dejarRastroDeRegistroYPago,
  separacionDelAnticipo,
  type DecisionDeSeparacion,
} from './separacion-del-anticipo.js';
import {
  conceptoDelDescuento,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

/** Lo que registrar un anticipo necesita además de lo común: Bancos, el reloj, los períodos y los eventos. */
export interface DependenciasDeAnticipos extends DependenciasDeDescuentos {
  bancos: OrdenesABancos;
  dineroGuardado: DineroGuardadoDeVentas;
  reloj: Reloj;
  periodos: PeriodosContables;
  eventos: PublicadorEventos;
  operaciones: RegistroDeOperaciones;
  politicas: PoliticasDeAnticipos;
  entregas: RepositorioDeEntregas;
  inicioContable: InicioContable;
  bancarizacion: Pick<PoliticasDePagos, 'umbralDeBancarizacion'>;
}

type Datos = { solicitud: SolicitudDeAnticipo; vista: VistaDeDescuentos };
type Caso = Datos & {
  montoCentavos: number;
  fecha: string;
  fechaContable?: string;
  entregadoEn?: Date;
  /** Corrección de un anticipo cuyo efectivo ya salió de la caja: no se exige que Bancos esté apagado. */
  salioDeLaCajaGeneral?: boolean;
  corrigeDescuentoId?: string;
};

export class RegistrarAnticipo {
  constructor(private readonly dependencias: DependenciasDeAnticipos) {}

  /**
   * Registra un anticipo de salario. Con la separación de funciones en `avisar` lo paga en el mismo acto: una nota de
   * débito o un cheque no negociable de Bancos (concepto «Anticipos de salario») o, sin Bancos, efectivo con el pagador
   * anotado; avisa `registra_y_paga` y deja el rastro `autorizar`. Si Bancos aplica su aprobación al pago, o la variable
   * `planilla.anticipos.separacion_de_funciones` es `bloquear`, el anticipo queda «por pagar» y lo paga otra persona
   * (`PagarAnticipo`). Sin forma de pago, con cualquier valor de la variable, también queda «por pagar»: quien registra
   * no entrega el dinero y no se pide el medio (lo elige quien paga). Nada se descuenta hasta el pago, y el asiento y el
   * plan del art. 99 toman la fecha del pago. Crea su descuento programado por el monto entregado, que las planillas descuentan en su cuota (solo
   * una vez pagado). El monto sale de la solicitud una sola vez. Queda en la auditoría y, al pagarse, publica
   * `planilla.anticipo_pagado`. Con la misma clave de idempotencia, un reintento no repite.
   * @throws MontosSinPermiso, AnticipoInvalido, RequiereBancos, PagoSinBancoConBancosActivo, FechaDePagoInvalida,
   *   PeriodoContableCerrado, TrabajadorSinCondicionParaElDescuento, RecursoNoEncontrado y lo que rechace Bancos.
   */
  ejecutar(operador: Operador, datos: Datos) {
    const { solicitud, vista } = datos;
    exigirPermisosDeEscritura(vista, false);
    const { unidadDeTrabajo, operaciones } = this.dependencias;
    const identidad = {
      empresaId: operador.empresaId,
      usuarioId: operador.usuarioId,
      clave: solicitud.claveDeIdempotencia,
      operacion: 'registrar_anticipo',
    };
    return unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(operaciones, identidad, () => this.registrar(operador, datos)),
    );
  }

  /**
   * El anticipo correcto cuando el dinero de uno mal registrado salió a esta persona: se registra ya entregado, con su
   * constancia, dentro de la transacción en curso. La separación de funciones no lo deja «por pagar»: el dinero ya salió;
   * queda el aviso y el rastro `autorizar`. Guarda la fecha real de la entrega aunque su mes esté cerrado; la partida la
   * lleva solo si es del mismo mes que la corrección y no es anterior al inicio contable (§37.23, 6; §37.25, 5). Si el
   * original salió de la caja general se guarda en efectivo sin banco aunque Bancos ya esté activo (§37.27, 3): lo decide
   * el caso de uso de la anulación, no viaja en la solicitud.
   */
  async entregarEnLaTransaccion(
    operador: Operador,
    datos: Datos & { salioDeLaCajaGeneral: boolean; corrigeDescuentoId: string },
  ) {
    const { solicitud, vista, salioDeLaCajaGeneral, corrigeDescuentoId } = datos;
    const montoCentavos = montoDelAnticipo(solicitud.monto);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const inicio = await this.dependencias.inicioContable.fecha(operador);
    const fechas = fechasDeLaCorreccion(solicitud.fecha ?? hoy, { hoy, inicio });
    const caso = { solicitud, vista, montoCentavos, salioDeLaCajaGeneral, corrigeDescuentoId, ...fechas };
    return this.registrarYPagar(operador, caso, 'efectivo_sin_banco');
  }

  private async registrar(operador: Operador, { solicitud, vista }: Datos) {
    const montoCentavos = montoDelAnticipo(solicitud.monto);
    const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
    const caso = { solicitud, vista, montoCentavos, fecha };
    const { forma } = solicitud;
    if (solicitud.delDineroGuardado) await tomarLoGuardado(this.dependencias.dineroGuardado, operador);
    if (forma === undefined) return this.dejarPorPagar(operador, caso, { advertencias: [] });
    const decision = await separacionDelAnticipo(this.dependencias, { operador, solicitud, montoCentavos, fecha });
    return decision.separacion === 'bloquear'
      ? this.dejarPorPagar(operador, caso, decision)
      : this.registrarYPagar(operador, caso, forma);
  }

  /** El anticipo queda «por pagar»: no se descuenta hasta que otra persona lo pague (`PagarAnticipo`). */
  private async dejarPorPagar(operador: Operador, caso: Caso, decision: Pick<DecisionDeSeparacion, 'advertencias'>) {
    const { descuentos, consultas, auditoria } = this.dependencias;
    const nuevo = await this.armar(operador, { ...caso, porPagar: true });
    await descuentos.agregar(nuevo);
    const creado = await consultas.obtener(nuevo.id.valor);
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: creado.id,
      accion: 'crear',
      anterior: creado,
    });
    return { descuento: proyectarDescuento(creado, caso.vista), avisos: [], advertencias: decision.advertencias };
  }

  /** Con `avisar`: se registra y se paga en el mismo acto, con el aviso y el rastro `autorizar`. */
  private async registrarYPagar(operador: Operador, caso: Caso, forma: FormaDePagoDirecto) {
    const { descuentos, consultas, auditoria, bancos } = this.dependencias;
    const nuevo = await this.armar(operador, { ...caso, porPagar: false });
    const pagado = await new PagadorDeAnticipos(bancos, consultas, this.dependencias.bancarizacion).pagar(
      operador,
      ordenDe({ ...caso, forma }, nuevo.id.valor),
    );
    await descuentos.agregar(DescuentoProgramado.reconstruir({ ...nuevo.instantanea(), pago: pagado.pago }));
    const creado = await consultas.obtener(nuevo.id.valor);
    await this.dejarLaEntrega(operador, { caso, creado, constancia: pagado.constancia });
    const conBancosActivo = caso.salioDeLaCajaGeneral === true && (await bancos.estaActivo(operador));
    const rastro = { operador, creado, motivo: caso.solicitud.motivo, conBancosActivo };
    const aviso = await dejarRastroDeRegistroYPago(auditoria, rastro);
    await this.informarElPago(operador, { caso, creado, pagado });
    await this.sacarSiVieneDeLoGuardado(operador, { caso, creado });
    return {
      descuento: proyectarDescuento(creado, caso.vista),
      avisos: pagado.avisos,
      advertencias: [aviso, ...pagado.advertencias],
    };
  }

  private async sacarSiVieneDeLoGuardado(
    operador: Operador,
    { caso, creado }: { caso: Caso; creado: DescuentoDto },
  ): Promise<void> {
    if (!caso.solicitud.delDineroGuardado) return;
    const { montoCentavos, fecha } = caso;
    const { id: anticipoDePlanillaId, trabajadorId } = creado;
    const anticipo = { anticipoDePlanillaId, trabajadorId, montoCentavos, fecha };
    await sacarElAnticipo(this.dependencias, operador, anticipo);
  }

  private informarElPago(
    operador: Operador,
    { caso, creado, pagado }: { caso: Caso; creado: DescuentoDto; pagado: AnticipoPagadoPor },
  ): Promise<void> {
    const { montoCentavos, fechaContable, corrigeDescuentoId } = caso;
    const correccion = { ...(fechaContable && { fechaContable }), ...(corrigeDescuentoId && { corrigeDescuentoId }) };
    return publicarAnticipoPagado(this.dependencias, { operador, creado, pagado, montoCentavos, ...correccion });
  }

  /** La entrega del efectivo, si lo hubo, y el pago en la auditoría. */
  private async dejarLaEntrega(
    operador: Operador,
    { caso, creado, constancia }: { caso: Caso; creado: DescuentoDto; constancia: ConstanciaDeEntrega | null },
  ): Promise<void> {
    const { montoCentavos, entregadoEn } = caso;
    const entrega = { operador, creado, montoCentavos, constancia, ...(entregadoEn && { entregadoEn }) };
    await registrarEntregaEnElActo(this.dependencias.entregas, entrega);
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: creado.id,
      accion: 'pagar',
      anterior: creado,
    });
  }

  /** El descuento del anticipo, con la ubicación de la ficha y el concepto de anticipos. */
  private async armar(operador: Operador, datos: Caso & { porPagar: boolean }): Promise<DescuentoProgramado> {
    const { solicitud, montoCentavos: monto, fecha, porPagar } = datos;
    const { consultas } = this.dependencias;
    const ubicacion = await ubicacionDelDescuento(consultas, { trabajadorId: solicitud.trabajadorId, fecha });
    const conceptoId = await conceptoDelDescuento(consultas, { clase: 'anticipo', conceptoId: solicitud.conceptoId });
    await exigirValesActivados(this.dependencias.politicas, operador, solicitud.valeDelPeriodo === true);
    const periodosMinimos = await this.dependencias.politicas.periodosMinimos(operador);
    return DescuentoProgramado.crear(Identificador.desde(operador.empresaId), {
      datos: {
        ...datosDeAnticipo(solicitud.trabajadorId, conceptoId, {
          autorizacionEscrita: solicitud.autorizacionEscrita === true,
          periodosMinimos,
        }),
        ...laCuota(solicitud, monto, periodosMinimos),
        montoTotalCentavos: monto,
        fechaDeInicio: fecha,
      },
      ubicacion,
      porPagar,
    });
  }
}

/** Lo que se le pide al pagador: el anticipo, su monto y fecha, y el descuento como documento de origen. */
const ordenDe = (caso: Caso & { forma: FormaDePagoDirecto }, documentoId: string) => ({
  dineroYaSalio: caso.salioDeLaCajaGeneral === true,
  solicitud: { ...caso.solicitud, forma: caso.forma },
  monto: caso.montoCentavos,
  fecha: caso.fecha,
  documentoId,
});
