import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RevisionDelPago } from '../../../../core/contratos/planilla-dinero-guardado.contratos.js';
import type { PagoDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import {
  AVISO_DE_DICIEMBRE_CERRADO,
  AVISO_DE_LA_BOLETA,
  avisoDeAntesDelInicio,
  avisoDeLibrosSinMover,
  constanciasQueCambian,
  diaDeEntrega,
  exigirAlgunCambio,
  exigirPagoCorregible,
  fechaAparte,
  seMuevenLosLibros,
  type CambiosDelPago,
  type ConstanciaCorregida,
} from '../../../dominio/pagos/correccion-de-pago.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { PagoNoCorregible } from '../../../dominio/pagos/errores-de-correccion.js';
import { exigirFechaDePago, exigirMotivoDePago, exigirPagador } from '../../../dominio/pagos/reglas-de-pago.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { planillaParaModificar } from '../planillas/dependencias-de-planillas.js';
import { exigirAlcanceCompletoDelPago } from './alcance-del-pago.js';
import { avisosDelIsrAlCorregir } from './avisos-del-dia-de-entrega.js';
import { avisosDelDiaDeEntrega, exigirDiaDeEntrega } from './dia-de-entrega.js';
import { CorregirFechaConPartidas } from './corregir-fecha-con-partidas.js';
import {
  ejecutarUnaVezEnPagos,
  exigirMontosParaPagar,
  pagoParaModificar,
  RECURSO_DE_PAGOS,
  type DependenciasDePagos,
} from './dependencias-de-pagos.js';
import { conAvisoDeAproboYPaga, dejarRastroDeAproboYPaga, exigirQuienAproboNoPaga } from './doble-control.js';
import { fichaDelPagoPorId, fichaParaAuditar } from './ficha-del-pago.js';

export interface SolicitudDeCorreccionDePago {
  motivo: string;
  /** `AAAA-MM-DD`: el día en que de verdad se entregó el dinero. */
  fechaDeEntrega: string;
  pagador: string;
  constancias?: ConstanciaCorregida[] | undefined;
  claveDeIdempotencia?: string | undefined;
}

export interface PedidoDeCorreccion {
  pagoId: string;
  solicitud: SolicitudDeCorreccionDePago;
  vista: VistaDeMontos;
  /** La ruta exige el permiso de anular; corregir pide además el de pagar. */
  puedePagar: boolean;
}

interface Correccion {
  pago: PagoDePlanilla;
  cambios: CambiosDelPago;
  motivo: string;
}

/** Sin Bancos ni retiro de por medio, aprobar y pagar uno mismo se avisa, no se bloquea. */
const SIN_APROBACION = { aplica: false, aprobadores: 0 };

const vigentesDe = (pago: PagoDePlanilla): string[] => pago.recibos.filter((r) => r.vigente).map((r) => r.reciboId);

/**
 * «Corregir el pago» (dinero sí entregado, dato mal anotado), en una sola transacción. Si el día cambia sin conteo desde
 * la menor de las dos fechas, con los dos meses abiertos y la salida en la fecha del pago, se revierte con la fecha
 * original y se registra con la real. Si no, el pago, su salida y sus partidas quedan y solo se escribe el día real.
 */
export class CorregirPago {
  private readonly conPartidas: CorregirFechaConPartidas;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.conPartidas = new CorregirFechaConPartidas(dependencias);
  }

  /**
   * @throws AccesoDenegado, MontosSinPermiso, PagoNoCorregible, CorreccionSinCambios, MotivoDePagoInvalido,
   *   PagadorInvalido, FechaDePagoInvalida, PagoFueraDeAlcance y lo que rechace quien guarda el dinero.
   */
  ejecutar(operador: Operador, pedido: PedidoDeCorreccion): Promise<PagoDto> {
    exigirMontosParaPagar(pedido.vista);
    if (!pedido.puedePagar) throw new AccesoDenegado('Para corregir un pago necesita además el permiso de pagar.');
    const clave = pedido.solicitud.claveDeIdempotencia;
    return ejecutarUnaVezEnPagos(this.dependencias, { operador, clave, operacion: 'corregir_pago' }, async () =>
      this.corregir(operador, await this.preparar(operador, pedido), pedido.vista),
    );
  }

  private async preparar(operador: Operador, { pagoId, solicitud }: PedidoDeCorreccion): Promise<Correccion> {
    const { pagos, consultas, dineroGuardado, reloj } = this.dependencias;
    await dineroGuardado.exigirDisponible(operador);
    const pago = await pagoParaModificar(pagos, pagoId);
    exigirPagoCorregible(pago);
    await exigirAlcanceCompletoDelPago(consultas, pago);
    if (!(await dineroGuardado.salioDeAhi(operador, { pagoDePlanillaId: pago.id }))) throw new PagoNoCorregible();
    exigirFechaDePago(solicitud.fechaDeEntrega, await reloj.hoy(operador));
    const cambios = {
      fechaDeEntrega: solicitud.fechaDeEntrega,
      pagador: exigirPagador(solicitud.pagador),
      constancias: constanciasQueCambian(pago, solicitud.constancias ?? []),
    };
    await exigirDiaDeEntrega(this.dependencias, {
      ...{ reciboIds: vigentesDe(pago), dia: cambios.fechaDeEntrega, campo: 'fechaDeEntrega' },
    });
    exigirAlgunCambio(pago, cambios);
    return { pago, cambios, motivo: exigirMotivoDePago(solicitud.motivo) };
  }

  /** Los candados van como al pagar: las planillas y después el turno del dinero. */
  private async corregir(operador: Operador, datos: Correccion, vista: VistaDeMontos): Promise<PagoDto> {
    const { pago, cambios } = datos;
    const { consultas, planillas, dineroGuardado } = this.dependencias;
    const deLasPlanillas = await consultas.planillasDe(vigentesDe(pago));
    for (const planillaId of [...deLasPlanillas].sort()) await planillaParaModificar(planillas, planillaId);
    await dineroGuardado.tomarTurno(operador);
    const revision = await dineroGuardado.revisar(operador, {
      pagoDePlanillaId: pago.id,
      fechaContable: pago.fecha,
      fechaDeEntrega: cambios.fechaDeEntrega,
      montoCentavos: pago.montoCentavos,
      anotadoEn: (await consultas.anotadoEn(pago.id)).toISOString(),
    });
    const abiertos = await this.mesesAbiertos(operador, pago.fecha, cambios.fechaDeEntrega);
    const situacion = { revision, abiertos, inicio: await this.dependencias.inicioContable.fecha(operador) };
    const aviso = await exigirQuienAproboNoPaga(this.dependencias, {
      ...{ operador, decision: SIN_APROBACION },
      recibos: deLasPlanillas.map((planillaId) => ({ planillaId })),
    });
    const conLibros = { ...situacion, mueve: mueveLosLibros(datos, situacion) };
    const vigente = await this.aplicar(operador, datos, conLibros.mueve);
    // Después de aplicar: lo retenido de cada mes ya es el corregido.
    const avisos = await this.avisos(operador, datos, conLibros);
    await dejarRastroDeAproboYPaga(this.dependencias, { pagoId: vigente, aviso });
    return fichaDelPagoPorId(this.dependencias, vigente, { vista, avisos: conAvisoDeAproboYPaga(avisos, aviso) });
  }

  private async mesesAbiertos(operador: Operador, antes: string, despues: string): Promise<MesesAbiertos> {
    const { periodos } = this.dependencias;
    return {
      antes: (await periodos.estadoDe(operador, antes)).abierta,
      despues: (await periodos.estadoDe(operador, despues)).abierta,
    };
  }

  /** @returns el id del pago que queda vigente. */
  private async aplicar(operador: Operador, datos: Correccion, mueve: boolean): Promise<string> {
    const { pago, cambios, motivo } = datos;
    const { fechaDeEntrega: fecha, pagador, constancias } = cambios;
    if (mueve) return (await this.conPartidas.ejecutar(operador, { pago, fecha, pagador, constancias, motivo })).id;
    await this.anotar(operador, datos);
    return pago.id;
  }

  /** Sin partidas: el pago se queda como está en los libros y se le escribe lo corregido. */
  private async anotar(operador: Operador, { pago, cambios, motivo }: Correccion): Promise<void> {
    const { pagos, auditoria } = this.dependencias;
    const anterior = await fichaParaAuditar(this.dependencias, pago);
    await pagos.corregir(pago.id, {
      pagador: cambios.pagador,
      fechaDeEntrega: fechaAparte(cambios.fechaDeEntrega, pago.fecha),
      usuarioId: operador.usuarioId,
      motivo,
    });
    for (const cambio of cambios.constancias) await pagos.cambiarConstancia(pago.id, cambio);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_PAGOS, registroId: pago.id, accion: 'corregir' },
      ...{ anterior, motivo },
    });
  }

  /** El día adelantado se avisa siempre, aunque la corrección solo cambie quién pagó. */
  private async avisos(operador: Operador, datos: Correccion, situacion: Situacion & { mueve: boolean }) {
    const { pago, cambios } = datos;
    const antes = diaDeEntrega(pago);
    const despues = cambios.fechaDeEntrega;
    const adelantado = await avisosDelDiaDeEntrega(this.dependencias, {
      ...{ operador, reciboIds: vigentesDe(pago), dia: despues },
    });
    if (antes === despues) return adelantado;
    const cambio = { operador, reciboIds: vigentesDe(pago), antes, despues };
    const delIsr = await avisosDelIsrAlCorregir(this.dependencias, cambio);
    const delInicio = avisoDeAntesDelInicio({ dia: despues, inicio: situacion.inicio, fecha: pago.fecha });
    const sinMover = situacion.mueve ? [] : avisoDeLibrosSinMover(...porQueNoSeMovio(datos, situacion));
    const avisos: AvisoDePago[] = [...adelantado, ...delIsr, ...delInicio, ...sinMover];
    // Antes del inicio no hay diciembre que corregir: es cosa de los saldos de apertura, que ya se avisan.
    const fechas = { antes: pago.fecha, despues: delInicio.length ? pago.fecha : despues };
    if (diciembreCerrado(situacion.abiertos, fechas)) avisos.push(AVISO_DE_DICIEMBRE_CERRADO);
    return [...avisos, ...situacion.revision.avisos, AVISO_DE_LA_BOLETA];
  }
}

/** Lo que decide si la fecha de los libros puede moverse. */
function condicionesDe({ pago, cambios }: Correccion, { revision, abiertos, inicio }: Situacion) {
  const { fechaDeEntrega: fecha } = cambios;
  const desdeElInicio = inicio === null || (fecha >= inicio && pago.fecha >= inicio);
  return { ...revision, mesesAbiertos: abiertos.antes && abiertos.despues, desdeElInicio };
}

/** Si el día nuevo es otro que el de los libros y nada lo impide. */
function mueveLosLibros(datos: Correccion, situacion: Situacion): boolean {
  const { pago, cambios } = datos;
  const { fechaDeEntrega: fecha } = cambios;
  return fecha !== diaDeEntrega(pago) && fecha !== pago.fecha && seMuevenLosLibros(condicionesDe(datos, situacion));
}

/** Las condiciones y las fechas con las que se explica que los libros se quedaron como estaban. */
function porQueNoSeMovio(datos: Correccion, situacion: Situacion): Parameters<typeof avisoDeLibrosSinMover> {
  const { pago, cambios } = datos;
  const { abiertos } = situacion;
  const cerrados = [...(abiertos.antes ? [] : [pago.fecha]), ...(abiertos.despues ? [] : [cambios.fechaDeEntrega])];
  return [condicionesDe(datos, situacion), { pago: pago.fecha, dia: cambios.fechaDeEntrega, cerrados }];
}

interface MesesAbiertos {
  antes: boolean;
  despues: boolean;
}

interface Situacion {
  revision: RevisionDelPago;
  abiertos: MesesAbiertos;
  /** El inicio de la contabilidad; `null` sin ella o sin inicio definido. */
  inicio: string | null;
}

const esDiciembre = (fecha: string): boolean => fecha.slice(5, 7) === '12';

const diciembreCerrado = (abiertos: MesesAbiertos, fechas: { antes: string; despues: string }): boolean =>
  (!abiertos.antes && esDiciembre(fechas.antes)) || (!abiertos.despues && esDiciembre(fechas.despues));
