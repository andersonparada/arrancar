import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import { AnticipoInvalido, TrabajadorSinCondicionParaElDescuento } from '../../../dominio/errores-de-descuento.js';
import { AnticipoPagado } from '../../../dominio/eventos-de-descuento.js';
import {
  proyectarDescuento,
  type DescuentoDto,
  type SolicitudDeAnticipo,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { PagadorDeAnticipos, type AnticipoPagadoPor } from './pagador-de-anticipos.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import {
  conceptoDelDescuento,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

/** Lo que registrar un anticipo necesita además de lo común: Bancos, el reloj, los períodos y los eventos. */
export interface DependenciasDeAnticipos extends DependenciasDeDescuentos {
  bancos: OrdenesABancos;
  reloj: Reloj;
  periodos: PeriodosContables;
  eventos: PublicadorEventos;
  operaciones: RegistroDeOperaciones;
}

export class RegistrarAnticipo {
  constructor(private readonly dependencias: DependenciasDeAnticipos) {}

  /**
   * Registra un anticipo de salario y lo paga: una nota de débito o un cheque no negociable de Bancos (concepto «Anticipos
   * de salario») o, sin Bancos, efectivo con el pagador anotado. Crea su descuento programado por el monto entregado, que
   * las planillas descuentan en su cuota. El monto sale de la solicitud una sola vez y se manda tal cual a Bancos. Queda en
   * la auditoría (`pagar`) y publica `planilla.anticipo_pagado`. Con la misma clave de idempotencia, un reintento no repite.
   * @throws MontosSinPermiso, AnticipoInvalido, RequiereBancos, PagoSinBancoConBancosActivo, FechaDePagoInvalida,
   *   PeriodoContableCerrado, TrabajadorSinCondicionParaElDescuento, RecursoNoEncontrado y lo que rechace Bancos.
   */
  ejecutar(operador: Operador, datos: { solicitud: SolicitudDeAnticipo; vista: VistaDeDescuentos }) {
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

  private async registrar(operador: Operador, datos: { solicitud: SolicitudDeAnticipo; vista: VistaDeDescuentos }) {
    const { solicitud, vista } = datos;
    const { descuentos, consultas, auditoria, bancos } = this.dependencias;
    const monto = montoDelAnticipo(solicitud.monto);
    const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
    const nuevo = await this.armar(operador, { solicitud, monto, fecha });
    const orden = { solicitud, monto, fecha, documentoId: nuevo.id.valor };
    const pagado = await new PagadorDeAnticipos(bancos, consultas).pagar(operador, orden);
    await descuentos.agregar(DescuentoProgramado.reconstruir({ ...nuevo.instantanea(), pago: pagado.pago }));
    const creado = await consultas.obtener(nuevo.id.valor);
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: creado.id,
      accion: 'pagar',
      anterior: creado,
    });
    await this.publicar(operador, { creado, pagado, monto });
    return { descuento: proyectarDescuento(creado, vista), avisos: pagado.avisos };
  }

  /** El descuento del anticipo, con la ubicación de la persona en la fecha y el concepto de anticipos. */
  private async armar(
    operador: Operador,
    datos: { solicitud: SolicitudDeAnticipo; monto: number; fecha: string },
  ): Promise<DescuentoProgramado> {
    const { solicitud, monto, fecha } = datos;
    const { consultas } = this.dependencias;
    const ubicacion = await consultas.ubicacionDelTrabajador(solicitud.trabajadorId, fecha);
    if (ubicacion === null) throw new TrabajadorSinCondicionParaElDescuento();
    const conceptoId = await conceptoDelDescuento(consultas, { clase: 'anticipo', conceptoId: solicitud.conceptoId });
    return DescuentoProgramado.crear(Identificador.desde(operador.empresaId), {
      datos: {
        ...datosDeAnticipo(solicitud.trabajadorId, conceptoId, solicitud.autorizacionEscrita === true),
        ...laCuota(solicitud, monto),
        montoTotalCentavos: monto,
        fechaDeInicio: fecha,
      },
      ubicacion,
      pago: { forma: solicitud.forma, fecha, movimientoId: null, pagador: solicitud.pagador ?? null },
    });
  }

  private async publicar(
    operador: Operador,
    datos: { creado: DescuentoDto; pagado: AnticipoPagadoPor; monto: number },
  ): Promise<void> {
    const { creado, pagado, monto } = datos;
    await this.dependencias.eventos.publicar([
      new AnticipoPagado({
        empresaId: operador.empresaId,
        descuentoId: creado.id,
        trabajadorId: creado.trabajadorId,
        fecha: pagado.pago.fecha,
        forma: pagado.pago.forma,
        movimientoId: pagado.pago.movimientoId,
        montoCentavos: monto,
      }),
    ]);
  }
}

/** Un anticipo no lleva nada de embargo ni de lo que alcanza la orden. */
function datosDeAnticipo(trabajadorId: string, conceptoId: string, autorizacionEscrita: boolean) {
  return {
    trabajadorId,
    conceptoId,
    clase: 'anticipo' as const,
    juzgado: null,
    expediente: null,
    fechaDeNotificacion: null,
    beneficiarioTerceroId: null,
    autorizacionEscrita,
    alcanzaAguinaldoYBono14: false,
    incluyeBonificacion: false,
    alimentosAtrasadosDesde: null,
  };
}

/** El monto entregado: un número positivo con hasta dos decimales. @throws AnticipoInvalido */
function montoDelAnticipo(texto: string): number {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(texto.trim()) || aCentavos(texto) <= 0) {
    throw new AnticipoInvalido('Escriba el monto del anticipo como un número mayor que cero, con hasta dos decimales.');
  }
  return aCentavos(texto);
}

/**
 * La cuota del anticipo: la que se pidió o, por omisión, el monto entre cinco períodos (CT art. 99), o todo en la primera
 * planilla si consta la autorización escrita. El dominio revisa el plazo mínimo.
 */
function laCuota(solicitud: SolicitudDeAnticipo, monto: number) {
  if (solicitud.porcentaje)
    return { forma: 'porcentaje' as const, cuotaCentavos: null, porcentaje: solicitud.porcentaje };
  const porOmision = solicitud.autorizacionEscrita === true ? monto : Math.ceil(monto / PERIODOS_POR_OMISION);
  const cuota = solicitud.cuota ? aCentavos(solicitud.cuota) : porOmision;
  return { forma: 'cuota' as const, cuotaCentavos: cuota, porcentaje: null };
}

const PERIODOS_POR_OMISION = 5;
