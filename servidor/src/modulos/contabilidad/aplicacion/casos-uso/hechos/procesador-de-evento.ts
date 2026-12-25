import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PlanDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { fechaDelPlan, partidasDelPlan } from '../../../dominio/hechos/plan-de-hecho.js';
import { planDesdeElInicio } from '../../../dominio/hechos/plan-desde-el-inicio.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from '../../../dominio/hechos/reglas/libro-de-compras-registrado.js';
import type { HechoGuardado, HechoPorAnotar } from '../../puertos/puertos-de-hechos.js';
import type { HallazgoDeSalida } from '../../../dominio/hechos/salidas-de-la-puente.js';
import { conError, enEspera, hechoDe, sinRegla } from './anotaciones-de-hecho.js';
import { BuscadorDeAnulacion } from './buscador-de-anulacion.js';
import { DeshacedorDeHecho } from './deshacedor-de-hecho.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDeHecho, type Generado } from './generador-de-hecho.js';
import { NombradorDeEnlaces } from './nombrador-de-enlaces.js';
import { planearConRegla } from './planear-con-regla.js';
import { resolverElPendiente } from './resolutor-de-pendientes.js';

export interface OpcionesDeProceso {
  /** Un reproceso no veta: una cancelación en un período cerrado se convierte en reversa. */
  reproceso: boolean;
  contexto: ContextoDeReglas;
  /** Se llama si al deshacer quedaron pendientes hechos posteriores (CT-ORI-u). */
  alDevolverPendientes?: () => void;
}

/** Lo que se contabiliza de un evento: su plan ya ajustado al inicio. */
interface Contabilizacion {
  evento: EventoParaRegla;
  plan: PlanDeHecho;
  contexto: ContextoDeReglas;
  reproceso: boolean;
  alDevolverPendientes?: () => void;
  /** El origen que este evento corrige, aunque el ajuste al inicio haya dejado el plan en cancelación. */
  origenCorregido: OrigenDePartida | null;
}

/** En línea ve la apertura armada de ahora; al reprocesar conserva la que vio entonces. */
const conLaAperturaVista = (
  evento: EventoParaRegla,
  { previo, opciones }: { previo: HechoGuardado | null; opciones: OpcionesDeProceso },
): EventoParaRegla => ({
  ...evento,
  aperturaVista: (opciones.reproceso ? previo?.aperturaVista : opciones.contexto.aperturaArmadaEn) ?? null,
});

/** El texto solo se guarda sin partida, salvo el de un aviso. */
function hechoGenerado(evento: EventoParaRegla, fecha: string, generado: Generado): HechoPorAnotar {
  const { estado, errorCodigo, motivo, detalle, fechaDelHecho = fecha } = generado;
  const sinPartida = estado === 'sin_partida' || estado === 'pendiente';
  const errorDetalle = detalle ?? (sinPartida ? motivo : undefined);
  return { ...hechoDe(evento, fechaDelHecho, estado), errorCodigo, errorDetalle };
}

const soloEstado = (estado: EstadoDeHecho): Generado => ({ estado, reprocesar: [] });

/** Por qué no queda nada que asentar: la compra conserva su texto. */
const anulado = (plan: PlanDeHecho): string =>
  partidasDelPlan(plan).some(({ origen }) => origen.modulo === RECURSO_DE_DOCUMENTOS_DE_COMPRA)
    ? 'La compra ya está anulada.'
    : 'El documento ya está anulado.';

/** Las cancelaciones y las correcciones (los planes en espera ya se anotaron antes de llegar aquí). */
const deshaceAlgo = (plan: PlanDeHecho): plan is Extract<PlanDeHecho, { tipo: 'cancelacion' | 'correccion' }> =>
  plan.tipo === 'cancelacion' || plan.tipo === 'correccion';

/**
 * Procesa un evento registrado (CT-P2): lo anota en la bandeja y arma su partida en un punto de guardado (`aislar`):
 * si falla con un error esperado, se deshace solo la partida, el hecho queda `con_error` y la operación del otro módulo
 * sigue. Procesar dos veces el mismo evento no hace nada (idempotencia por la llave del hecho).
 */
export class ProcesadorDeEvento {
  private readonly generadorDeHecho: GeneradorDeHecho;
  private readonly anulaciones: BuscadorDeAnulacion;
  private readonly deshacedor: DeshacedorDeHecho;
  private readonly nombrador: NombradorDeEnlaces;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.anulaciones = new BuscadorDeAnulacion(dependencias);
    this.generadorDeHecho = new GeneradorDeHecho(dependencias);
    this.deshacedor = new DeshacedorDeHecho(dependencias, this.generadorDeHecho);
    this.nombrador = new NombradorDeEnlaces(dependencias.llaves);
  }

  /** @returns el estado en que quedó el hecho, o `null` si Contabilidad no sabe contabilizar ese evento. */
  async procesar(
    operador: Operador,
    evento: EventoParaRegla,
    opciones: OpcionesDeProceso,
  ): Promise<EstadoDeHecho | null> {
    const regla = this.dependencias.catalogo.de(evento.nombre);
    if (!regla) return null;
    const previo = await this.dependencias.hechos.buscarBloqueando(evento.id);
    if (previo && !(opciones.reproceso && ['pendiente', 'con_error'].includes(previo.estado))) return previo.estado;
    const visto = conLaAperturaVista(evento, { previo, opciones });
    const plan = planearConRegla(regla, visto, opciones.contexto);
    if ('estado' in plan) return this.anotar(plan);
    return this.aplicar(operador, { evento: visto, plan, opciones });
  }

  private async anotar(hecho: HechoPorAnotar): Promise<EstadoDeHecho> {
    await this.dependencias.hechos.anotar(hecho);
    return hecho.estado;
  }

  private async aplicar(
    operador: Operador,
    datos: { evento: EventoParaRegla; plan: PlanDeHecho; opciones: OpcionesDeProceso },
  ): Promise<EstadoDeHecho> {
    const { evento, opciones } = datos;
    const fecha = fechaDelPlan(datos.plan);
    if (datos.plan.tipo === 'sin_partida') return this.anotarSinPartida(operador, { ...datos, plan: datos.plan });
    const desdeElInicio = planDesdeElInicio(datos.plan, opciones.contexto, evento);
    if (!desdeElInicio) return this.anotar(hechoDe(evento, fecha, 'anterior_al_inicio'));
    const plan = await this.anulaciones.sinAnulados(desdeElInicio, opciones.contexto);
    if (!plan) return this.anotar({ ...hechoDe(evento, fecha, 'sin_partida'), errorDetalle: anulado(desdeElInicio) });
    if (plan.tipo === 'sin_regla') return this.anotar(sinRegla(evento, plan.fechaDelHecho, plan.detalle));
    if (plan.tipo === 'en_espera') return this.anotar(enEspera(evento, fecha, plan));
    if (plan.tipo === 'cancelacion') await this.deshacedor.exigirSinVeto({ plan, reproceso: opciones.reproceso });
    await this.dependencias.hechos.anotar(hechoDe(evento, fecha, 'pendiente'));
    const origenCorregido = datos.plan.tipo === 'correccion' ? datos.plan.cancelacion.origen : null;
    return this.contabilizar(operador, { evento, plan, origenCorregido, fecha, ...opciones });
  }

  private async anotarSinPartida(
    operador: Operador,
    datos: {
      evento: EventoParaRegla;
      plan: Extract<PlanDeHecho, { tipo: 'sin_partida' }>;
      opciones: OpcionesDeProceso;
    },
  ): Promise<EstadoDeHecho> {
    const { evento, plan, opciones } = datos;
    const { fechaDelHecho: fecha, resuelve: pendiente } = plan;
    try {
      if (pendiente) await resolverElPendiente(this.dependencias, { pendiente, nombre: evento.nombre, fecha });
    } catch (error) {
      return this.anotar(conError(evento, fecha, error));
    }
    const estado = await this.anotar({ ...hechoDe(evento, fecha, 'sin_partida'), avisoCodigo: plan.aviso });
    if (plan.reprocesar) await this.reprocesarSalidas(operador, [plan.reprocesar], opciones.contexto);
    return estado;
  }

  private async contabilizar(operador: Operador, datos: Contabilizacion & { fecha: string }): Promise<EstadoDeHecho> {
    const { evento, fecha } = datos;
    try {
      const generado = await this.dependencias.unidadDeTrabajo.aislar(() => this.hacer(operador, datos));
      const { estado, reprocesar } = generado;
      await this.dependencias.hechos.resolver(hechoGenerado(evento, fecha, generado));
      await this.reprocesarSalidas(operador, reprocesar, datos.contexto);
      return estado;
    } catch (error) {
      const hecho = conError(evento, fecha, await this.nombrador.conNombres(error, operador, datos.contexto));
      await this.dependencias.hechos.resolver(hecho);
      return hecho.estado;
    }
  }

  private async hacer(operador: Operador, datos: Contabilizacion): Promise<Generado> {
    const { plan } = datos;
    if (plan.tipo === 'partida') return this.generadorDeHecho.generar(operador, { ...datos, partidas: [plan.partida] });
    if (plan.tipo === 'partidas') return this.generadorDeHecho.generar(operador, { ...datos, partidas: plan.partidas });
    return deshaceAlgo(plan) ? this.deshacedor.deshacer(operador, { ...datos, plan }) : soloEstado('sin_partida');
  }

  /** La salida que esperaba un dato de este hecho se vuelve a contabilizar. */
  private async reprocesarSalidas(
    operador: Operador,
    salidas: readonly HallazgoDeSalida[],
    contexto: ContextoDeReglas,
  ): Promise<void> {
    for (const salida of salidas) {
      const eventos = await this.dependencias.pendientes.conDato([salida.evento], salida);
      for (const { evento, estado } of eventos) {
        if (estado === 'con_error') await this.procesar(operador, evento, { reproceso: true, contexto });
      }
    }
  }
}
