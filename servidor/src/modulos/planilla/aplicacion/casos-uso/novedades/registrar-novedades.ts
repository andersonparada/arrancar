import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Intervencion } from '../../puertos/puertos-de-planillas.js';
import { DatoInvalido } from '../../../../core/compartido/dominio/errores.js';
import { faltaLoProducido } from '../../../dominio/asueto-a-destajo.js';
import { CLASE_EN_DESCANSO } from '../../../dominio/datos-de-novedad.js';
import { NovedadNoAdmitidaEnFiniquito } from '../../../dominio/errores-de-finiquito.js';
import type { Novedad } from '../../../dominio/novedad.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import {
  proyectarMontosDeNovedad,
  TOPE_DE_NOVEDADES_POR_LOTE,
  type NovedadDto,
  type SolicitudDeNovedad,
} from '../../dto/novedad.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { avisarDiasEnDescanso } from '../../avisar-dias-en-descanso.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import { PreparadorDeNovedades, type AcumuladoDelLote, type ContextoDeNovedad } from '../../preparador-de-novedades.js';
import { planillaExistente } from '../planillas/dependencias-de-planillas.js';
import { RECURSO_DE_NOVEDADES, type DependenciasDeNovedades } from './dependencias-de-novedades.js';

/** El lote viene vacío o pasa del tope. */
class LoteDeNovedadesInvalido extends DatoInvalido {
  readonly codigo = 'lote_de_novedades_invalido';

  constructor() {
    super(`Mande de 1 a ${TOPE_DE_NOVEDADES_POR_LOTE} novedades por vez.`);
  }
}

/** Qué se registra y contra qué planilla (si es la de un grupo, la ruta de la planilla; si es del celular, ninguna). */
export interface PeticionDeNovedades {
  novedades: SolicitudDeNovedad[];
  planillaId: string | null;
  vista: VistaDeMontos;
  /** Con la misma clave, un reintento devuelve lo ya registrado en vez de repetirlo. */
  claveDeIdempotencia?: string;
}

export class RegistrarNovedades {
  private readonly preparador: PreparadorDeNovedades;

  constructor(private readonly dependencias: DependenciasDeNovedades) {
    this.preparador = new PreparadorDeNovedades(dependencias.consultas, dependencias.cifras, dependencias.descansos);
  }

  /**
   * Registra un lote de novedades todo o nada: cada una se revisa contra sus topes (S14) y contra la condición vigente
   * de la persona ese día, que fija su localidad y su grupo. Con planilla, debe ser un borrador y cada novedad caer en su
   * período y su grupo; quien la registra queda como interviniente (S1). Las de clase `monto` exigen ver montos y quedan
   * en la auditoría. Con una clave de idempotencia, repetir el envío devuelve lo ya registrado sin duplicar nada.
   * @throws RecursoNoEncontrado si la planilla, el trabajador o el concepto no existen o el usuario no los ve.
   * @throws PlanillaNoEditable si la planilla no es un borrador.
   * @throws NovedadNoAdmitidaEnFiniquito si la planilla es un finiquito y la novedad no es de monto.
   * @throws MontosSinPermiso, NovedadInvalida, ConceptoNoSirveParaLaNovedad, NovedadFueraDelPeriodo, NovedadDeOtroGrupo o
   *   TrabajadorSinCondicionEnLaFecha si una novedad no cumple.
   */
  async ejecutar(operador: Operador, peticion: PeticionDeNovedades): Promise<NovedadDto[]> {
    const { novedades, claveDeIdempotencia: clave } = peticion;
    if (novedades.length < 1 || novedades.length > TOPE_DE_NOVEDADES_POR_LOTE) throw new LoteDeNovedadesInvalido();
    const { empresaId, usuarioId } = operador;
    const identidad = { empresaId, usuarioId, clave, operacion: 'novedades_de_campo' };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(this.dependencias.operaciones, identidad, () => this.registrar(operador, peticion)),
    );
  }

  private async registrar(
    operador: Operador,
    { novedades, planillaId, vista }: PeticionDeNovedades,
  ): Promise<NovedadDto[]> {
    const planilla = await this.planillaBorrador(planillaId);
    if (planilla?.tipo === 'finiquito' && novedades.some(({ clase }) => clase !== 'monto')) {
      throw new NovedadNoAdmitidaEnFiniquito();
    }
    await this.dependencias.novedades.bloquearPersonas(novedades.map(({ trabajadorId }) => trabajadorId));
    const hoy = () => this.dependencias.reloj.hoy(operador);
    const creadas = await this.prepararTodas(novedades, { empresaId: operador.empresaId, planilla, vista, hoy });
    await this.dependencias.novedades.agregarVarias(creadas);
    await this.anotarYAuditar(operador, { creadas, planillaId });
    const { consultas, descansos } = this.dependencias;
    const guardadas = await unoPorUno(creadas, async (n) =>
      proyectarMontosDeNovedad(await consultas.obtener(n.id.valor), vista),
    );
    const sinProducir = new Set(creadas.filter(quedoSinProducir).map(({ id }) => id.valor));
    return avisarDiasEnDescanso({ descansos, consultas, sinProducir }, guardadas);
  }

  private async planillaBorrador(planillaId: string | null): Promise<Readonly<PropiedadesDePlanilla> | null> {
    if (planillaId === null) return null;
    const planilla = await planillaExistente(this.dependencias.planillas, planillaId);
    planilla.exigirBorradorParaNovedades();
    return planilla.instantanea();
  }

  private async prepararTodas(
    solicitudes: SolicitudDeNovedad[],
    base: Omit<ContextoDeNovedad, 'acumulado'>,
  ): Promise<Novedad[]> {
    const acumulado: AcumuladoDelLote = new Map();
    const creadas: Novedad[] = [];
    for (const solicitud of solicitudes) {
      creadas.push(await this.preparador.preparar(solicitud, { ...base, acumulado }));
    }
    return creadas;
  }

  /** Con planilla, anota a quien registró cada novedad; las de monto, además, dejan su rastro en la auditoría (S1, S15). */
  private async anotarYAuditar(
    operador: Operador,
    { creadas, planillaId }: { creadas: Novedad[]; planillaId: string | null },
  ): Promise<void> {
    const { intervinientes, auditoria, consultas } = this.dependencias;
    if (planillaId !== null) {
      await intervinientes.anotar(creadas.map((novedad) => intervencionDe(novedad, { planillaId, operador })));
    }
    for (const novedad of creadas.filter((n) => n.instantanea().clase === 'monto')) {
      const registroId = novedad.id.valor;
      await auditoria.registrar({
        recurso: RECURSO_DE_NOVEDADES,
        registroId,
        accion: 'crear',
        anterior: await consultas.obtener(registroId),
      });
    }
  }
}

/** Horas con recargo sin precio ni producción: a destajo se pagarían con la hora mínima. */
const quedoSinProducir = (novedad: Novedad): boolean => {
  const { clase, ...escrito } = novedad.instantanea();
  return clase === CLASE_EN_DESCANSO && faltaLoProducido(escrito, { aDestajo: true });
};

export function intervencionDe(
  novedad: Novedad,
  { planillaId, operador }: { planillaId: string; operador: Operador },
): Intervencion {
  const { clase, localidadId } = novedad.instantanea();
  return {
    planillaId,
    usuarioId: operador.usuarioId,
    papel: clase === 'monto' ? 'novedad_de_monto' : 'novedad',
    referenciaId: novedad.id.valor,
    localidadId,
  };
}
