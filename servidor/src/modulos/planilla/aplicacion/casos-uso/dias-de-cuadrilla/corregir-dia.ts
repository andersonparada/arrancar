import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import * as errores from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type { AvisoDelDia, RespuestaDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import { avisosDelDia } from './avisos-del-dia.js';
import type { DependenciasDeCorreccion } from './dependencias-de-dias.js';
import { escribirLaCorreccion, hayCambios } from './escribir-la-correccion.js';
import { ordenDeLaCorreccion } from './labores-de-la-correccion.js';
import { enviarACultivos, trabajoSinSiembra, ponerTextos } from './labores-en-siembras.js';
import * as preparacion from './preparar-correccion.js';
import { resumenDe } from './resumen-del-envio.js';
import { proyectarDia } from './ver-el-dia.js';

export const RECURSO_DE_DIAS = 'planilla.dias-de-cuadrilla';

const YA_CALCULADA = new Set(['calculada', 'aprobada', 'pagada']);

/** El motivo solo se pide a quien corrige lo de otro, o si la planilla de esa fecha ya se calculó (§8.2). */
function exigirMotivo(
  operador: Operador,
  { leido, planillas }: preparacion.CorreccionPreparada,
  motivo: string | null,
): void {
  if (motivo !== null) return;
  if (leido.dia.creadoPor !== operador.usuarioId) throw errores.motivoDeCorreccionRequerido('otra_persona');
  if (planillas.some(({ estado }) => YA_CALCULADA.has(estado))) {
    throw errores.motivoDeCorreccionRequerido('planilla_calculada');
  }
}

const numero = (horas: string | null) => (horas === null ? null : Number(horas));

export class CorregirDiaDeCuadrilla {
  constructor(private readonly dependencias: DependenciasDeCorreccion) {}

  /**
   * Recibe el día completo y reemplaza solo lo distinto: a quien no cambió no se le toca nada, y lo de quien ya está en una
   * planilla no cambia. Con la misma clave, un reintento devuelve lo que respondió la primera vez.
   * @throws DiaNoSePuedeGuardar (`dia_cambiado`, `dia_fuera_de_alcance`, `persona_en_planilla`,
   *   `motivo_de_correccion_requerido`…), ClaveConOtroContenido, RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, peticion: preparacion.PeticionDeCorreccionDeDia): Promise<RespuestaDeDia> {
    const { unidadDeTrabajo, operaciones } = this.dependencias;
    const { empresaId, usuarioId } = operador;
    const { claveDeIdempotencia: clave, ...contenido } = peticion.solicitud;
    const identidad = { empresaId, usuarioId, clave, operacion: 'correccion_de_dia' };
    const resumen = resumenDe({ diaId: peticion.diaId, ...contenido });
    return unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(operaciones, { ...identidad, resumen }, () => this.corregir(operador, peticion)),
    );
  }

  private async corregir(operador: Operador, peticion: preparacion.PeticionDeCorreccionDeDia): Promise<RespuestaDeDia> {
    const preparada = await preparacion.prepararCorreccion(this.dependencias, operador, peticion);
    const { leido, abierto, cambios } = preparada;
    const { diaId, solicitud } = peticion;
    const { version } = leido.dia;
    const mismoHorario = numero(leido.dia.horasDelDiaCorto) === numero(abierto.solicitud.horasDelDiaCorto ?? null);
    if (mismoHorario && !hayCambios(cambios, leido.dia.nadieTrabajo, abierto.solicitud.nadieTrabajo)) {
      return { diaId, version, avisos: [], labores: [] };
    }
    exigirMotivo(operador, preparada, solicitud.motivo);
    await ponerTextos(this.dependencias, operador, { tarjetas: cambios.tarjetas.agregadas, fecha: leido.dia.fecha });
    await this.aplicar(preparada, solicitud.motivo);
    const orden = ordenDeLaCorreccion(preparada, solicitud.motivo);
    const { labores, avisos } = await enviarACultivos(this.dependencias, operador, orden);
    await this.descartarElBorrador(operador, preparada);
    const delDia = await this.avisos(operador, preparada);
    return { diaId, version: version + 1, avisos: [...delDia, ...avisos], labores };
  }

  /** Escribe lo distinto, sube la versión y deja en la auditoría el día como estaba. */
  private async aplicar(preparada: preparacion.CorreccionPreparada, motivo: string | null): Promise<void> {
    const { correccion, auditoria } = this.dependencias;
    const { leido, abierto, pagos, enPlanilla, cambios } = preparada;
    const antes = proyectarDia(leido, enPlanilla);
    await escribirLaCorreccion(this.dependencias, leido, { cambios, pagos });
    const { retiradas, agregadas } = cambios.personas;
    const { nadieTrabajo } = abierto.solicitud;
    const sinCambiosDeAsistencia =
      leido.dia.sinCambiosDeAsistencia &&
      !cambiaLaAsistencia(
        retiradas,
        agregadas.map(({ asistencia }) => asistencia),
      );
    const horasDelDiaCorto = abierto.solicitud.horasDelDiaCorto ?? null;
    await correccion.avanzar({ ...leido.dia, nadieTrabajo, sinCambiosDeAsistencia, horasDelDiaCorto });
    const registro = { recurso: RECURSO_DE_DIAS, registroId: leido.dia.id, accion: 'corregir' as const };
    await auditoria.registrar({ ...registro, motivo, anterior: antes });
  }

  /** Solo de quienes cambiaron: lo demás ya se avisó al anotarlo. */
  private avisos(
    operador: Operador,
    { abierto, plan, planillas, cambios }: preparacion.CorreccionPreparada,
  ): Promise<AvisoDelDia[]> {
    const cambiados = new Set(cambios.personas.agregadas.map(({ asistencia }) => asistencia.trabajadorId));
    return avisosDelDia(this.dependencias, operador, {
      planes: plan.planes.filter(({ persona }) => cambiados.has(persona.trabajadorId)),
      condiciones: plan.leido.condiciones,
      planillas,
      soloQuita: cambios.personas.agregadas.length === 0 && cambios.personas.retiradas.length > 0,
      fecha: abierto.solicitud.fecha,
      cuadrillaId: abierto.solicitud.cuadrillaId,
      horasDelDiaCorto: abierto.solicitud.horasDelDiaCorto ?? null,
      grupoDelDia: abierto.cuadrilla.grupoDePagoId,
      posiblesDuplicados: plan.fichas.posiblesDuplicados,
      sinSiembra: cambiados.size > 0 ? trabajoSinSiembra(abierto.solicitud, abierto.formas) : null,
    });
  }

  private descartarElBorrador(
    { empresaId, usuarioId }: Operador,
    { abierto }: preparacion.CorreccionPreparada,
  ): Promise<void> {
    const { cuadrillaId, localidadId, fecha } = abierto.solicitud;
    return this.dependencias.borradores.descartar({ empresaId, usuarioId, cuadrillaId, localidadId, fecha });
  }
}

interface Situacion {
  trabajadorId: string;
  situacion: string;
}

/** ¿Cambió quién vino? Con eso deja de ser el día «tal como se propuso». */
function cambiaLaAsistencia(antes: { asistencia: Situacion }[], despues: Situacion[]): boolean {
  const previas = new Map(antes.map(({ asistencia }) => [asistencia.trabajadorId, asistencia.situacion]));
  return previas.size !== despues.length || despues.some((a) => previas.get(a.trabajadorId) !== a.situacion);
}
