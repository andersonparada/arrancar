import { sumarDias } from '../../../dominio/periodos-de-planilla.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MotivoQueJustifica } from '../../../dominio/datos-de-novedad.js';
import {
  FaltaEnPlanillaCalculada,
  FaltaYaJustificada,
  NoEsUnaFaltaSinJustificar,
  NovedadYaAnulada,
  PlanillaCambioAlJustificar,
} from '../../../dominio/errores-de-novedad.js';
import type { PropiedadesDeNovedad } from '../../../dominio/novedad.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import type { VolverABorrador } from '../planillas/volver-a-borrador.js';
import { planillaParaModificar } from '../planillas/dependencias-de-planillas.js';
import type { AnularNovedad } from './anular-novedad.js';
import { novedadExistente, type DependenciasDeNovedades } from './dependencias-de-novedades.js';
import type { RegistrarNovedades } from './registrar-novedades.js';

export interface PeticionDeJustificacion {
  novedadId: string;
  motivo: MotivoQueJustifica;
  vista: VistaDeMontos;
  /** Puede devolver a borrador una planilla calculada (calcular y ver montos). */
  puedeDevolver: boolean;
  /** Con la misma clave, un reintento devuelve lo ya hecho en vez de repetirlo. */
  claveDeIdempotencia?: string;
}

/** Qué le pasó a la planilla que había tomado la falta. */
export interface JustificacionDto {
  caso: 'sin_planilla' | 'calculada' | 'cerrada';
  planilla: (Pick<PropiedadesDePlanilla, 'numero' | 'anio' | 'complementaA'> & { id: string }) | null;
}

type Falta = Readonly<PropiedadesDeNovedad>;

export type DependenciasDeJustificacion = Pick<
  DependenciasDeNovedades,
  'unidadDeTrabajo' | 'novedades' | 'consultas' | 'planillas' | 'operaciones'
> & {
  registrar: Pick<RegistrarNovedades, 'ejecutar'>;
  anular: Pick<AnularNovedad, 'ejecutar'>;
  volverABorrador: Pick<VolverABorrador, 'ejecutar'>;
};

export class JustificarFalta {
  constructor(private readonly dependencias: DependenciasDeJustificacion) {}

  /**
   * Justifica una falta en una sola transacción: anota el permiso o la suspensión en su fecha y con sus días y, si
   * ninguna planilla aprobada o pagada la tomó, anula la falta (una planilla calculada vuelve antes a borrador). Lo que
   * pasa lo decide el estado real de la planilla. Nunca deja dos permisos del mismo día.
   * @throws RecursoNoEncontrado si la falta o su planilla no existen o el usuario no las ve.
   * @throws NoEsUnaFaltaSinJustificar, FaltaYaJustificada, NovedadYaAnulada o FaltaEnPlanillaCalculada.
   * @throws NovedadDelDiaDeCuadrilla si se anotó en El día de la cuadrilla y ninguna planilla aprobada la tomó.
   */
  ejecutar(operador: Operador, peticion: PeticionDeJustificacion): Promise<JustificacionDto> {
    const { empresaId, usuarioId } = operador;
    const { claveDeIdempotencia: clave, novedadId, motivo } = peticion;
    const resumen = `${novedadId}:${motivo}`;
    const identidad = { empresaId, usuarioId, clave, operacion: 'justificar_falta', resumen };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(this.dependencias.operaciones, identidad, () => this.justificar(operador, peticion)),
    );
  }

  private async justificar(operador: Operador, peticion: PeticionDeJustificacion): Promise<JustificacionDto> {
    const { falta, planilla } = await this.bloquearYLeer(peticion.novedadId);
    await this.exigirPorJustificar(falta);
    const hecho = resultadoDe(planilla);
    if (hecho.caso === 'calculada') await this.devolver(operador, { peticion, planilla: hecho.planilla! });
    await this.anotarElPermiso(operador, { falta, peticion });
    if (hecho.caso !== 'cerrada') await this.dependencias.anular.ejecutar(operador, peticion.novedadId);
    return hecho;
  }

  /** La planilla primero y después la persona, en el mismo orden que al calcular y aprobar. */
  private async bloquearYLeer(novedadId: string) {
    const { novedades, planillas } = this.dependencias;
    const leida = (await novedadExistente(novedades, novedadId)).instantanea();
    const planilla = leida.planillaId ? await planillaParaModificar(planillas, leida.planillaId) : null;
    await novedades.bloquearPersonas([leida.trabajadorId]);
    const falta = (await novedadExistente(novedades, novedadId)).instantanea();
    if (falta.planillaId !== leida.planillaId) throw new PlanillaCambioAlJustificar();
    return { falta, planilla: planilla?.instantanea() ?? null };
  }

  private async exigirPorJustificar(falta: Falta): Promise<void> {
    if (falta.motivoDeAusencia !== 'injustificada') throw new NoEsUnaFaltaSinJustificar();
    const { trabajadorId, fecha, cantidad } = falta;
    const hasta = sumarDias(fecha, Math.max(0, Math.ceil(Number(cantidad ?? 1)) - 1));
    const deEsosDias = await this.dependencias.consultas.listar({ trabajadorId, hasta, terminaDesde: fecha });
    const justificada = deEsosDias.some((n) => n.clase === 'ausencia' && n.motivoDeAusencia !== 'injustificada');
    if (justificada) throw new FaltaYaJustificada();
    if (falta.estado === 'anulada') throw new NovedadYaAnulada();
  }

  private async devolver(
    operador: Operador,
    { peticion, planilla }: { peticion: PeticionDeJustificacion; planilla: NonNullable<JustificacionDto['planilla']> },
  ): Promise<void> {
    if (!peticion.puedeDevolver) throw new FaltaEnPlanillaCalculada(planilla.numero);
    await this.dependencias.volverABorrador.ejecutar(operador, { planillaId: planilla.id, vista: peticion.vista });
  }

  private async anotarElPermiso(
    operador: Operador,
    { falta, peticion }: { falta: Falta; peticion: PeticionDeJustificacion },
  ): Promise<void> {
    const { trabajadorId, fecha, cantidad } = falta;
    const permiso = { trabajadorId, fecha, cantidad, clase: 'ausencia' as const, motivoDeAusencia: peticion.motivo };
    await this.dependencias.registrar.ejecutar(operador, {
      novedades: [permiso],
      planillaId: null,
      vista: peticion.vista,
    });
  }
}

function resultadoDe(planilla: Readonly<PropiedadesDePlanilla> | null): JustificacionDto {
  if (!planilla) return { caso: 'sin_planilla', planilla: null };
  const { estado, id, numero, anio, complementaA } = planilla;
  const cerrada = estado === 'aprobada' || estado === 'pagada';
  const caso = cerrada ? 'cerrada' : estado === 'calculada' ? 'calculada' : 'sin_planilla';
  return { caso, planilla: { id: id.valor, numero, anio, complementaA } };
}
