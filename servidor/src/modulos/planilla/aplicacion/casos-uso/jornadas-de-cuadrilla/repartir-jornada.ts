import type { Cuadrilla } from '../../../dominio/cuadrillas/cuadrilla.js';
import { AsistenteDeOtroGrupo, RepartoCambiado } from '../../../dominio/cuadrillas/errores-de-jornada.js';
import type { JornadaDeCuadrilla } from '../../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import { exigirQueCuadre } from '../../../dominio/cuadrillas/reparto.js';
import { cuadrillaExistente } from '../cuadrillas/dependencias-de-cuadrillas.js';
import type { RespuestaDeJornada, SolicitudDeReparto } from '../../dto/jornada-de-cuadrilla.dto.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import { proyectarMontosDeJornada } from '../../proyector-de-cuadrillas.js';
import { jornadaParaCambiar, type Operador } from './dependencias-de-jornadas.js';
import type { DependenciasDelReparto } from './dependencias-del-reparto.js';
import { escribirReparto } from './escribir-reparto.js';
import { darDeAltaALasNuevas, type PermisosDelReparto, type PersonaConFicha } from './altas-del-reparto.js';
import { conAsistentes } from './consultar-jornadas.js';
import { condicionesDe, exigirQueNadieCambiara } from './personas-del-reparto.js';
import type { CondicionDelReparto } from '../../puertos/puertos-de-reparto.js';
import { avisosDeAtraso, avisosDePlanilla } from './preparar-jornada.js';

export interface PeticionDeReparto {
  jornadaId: string;
  solicitud: SolicitudDeReparto;
  permisos: PermisosDelReparto;
}

/** Lo que ya se leyó y revisó de la jornada antes de escribir. */
export interface RepartoPreparado {
  jornada: JornadaDeCuadrilla;
  cuadrilla: Cuadrilla;
  personas: PersonaConFicha[];
  condiciones: Map<string, CondicionDelReparto>;
}

const mismaVersion = (vista: string | null, actual: string | null) =>
  vista === null || actual === null ? vista === actual : Date.parse(vista) === Date.parse(actual);

export class RepartirJornada {
  constructor(private readonly dependencias: DependenciasDelReparto) {}

  /**
   * Reparte la jornada entre personas con nombre y crea sus novedades; volver a repartir reemplaza el reparto anterior
   * sin borrarlo. Recibe la lista completa. Todo o nada, en una transacción y con los candados siempre en el mismo
   * orden: la jornada, las planillas de la fecha y las personas.
   * @throws JornadasAnterioresSinRepartir, PrimerDiaInvalido, MotivoDelPrimerDiaRequerido,
   *   RecursoNoEncontrado, JornadaDeContratista, JornadaAnulada, RepartoCambiado, RepartoNoCuadra, AccesoDenegado,
   *   AsistentesSinCondicion, AsistenteSinTareas, AsistenteYaRegistrado, AsistenteDeOtroGrupo, UnidadSinTarifa,
   *   JornadaEnPlanillaCalculada, JornadaEnPlanillaCerrada o RepartoFueraDeAlcance.
   */
  ejecutar(operador: Operador, peticion: PeticionDeReparto): Promise<RespuestaDeJornada> {
    const { unidadDeTrabajo, operaciones } = this.dependencias;
    const { empresaId, usuarioId } = operador;
    const identidad = {
      empresaId,
      usuarioId,
      clave: peticion.solicitud.claveDeIdempotencia,
      operacion: `reparto_de_jornada:${peticion.jornadaId}`,
    };
    return unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(operaciones, identidad, () => this.repartir(operador, peticion)),
    );
  }

  private async repartir(operador: Operador, peticion: PeticionDeReparto): Promise<RespuestaDeJornada> {
    const preparado = await this.preparar(operador, peticion);
    const avisos = await escribirReparto(this.dependencias, operador, preparado);
    const { jornada } = preparado;
    const { grupoDePagoId, fecha } = jornada.instantanea();
    const grupos = [grupoDePagoId!, ...[...preparado.condiciones.values()].map((c) => c.grupoDePagoId)];
    const planillas = await this.dependencias.consultas.planillasDeLaFecha([...new Set(grupos)], fecha);
    const dto = await this.dependencias.consultas.obtener(jornada.id.valor);
    const asistentes = await this.dependencias.consultas.asistentes(jornada.id.valor);
    return {
      jornada: { ...proyectarMontosDeJornada(dto, peticion.permisos.vista), ...conAsistentes(dto, asistentes) },
      avisos: [
        ...avisos,
        ...avisosDePlanilla(planillas),
        ...(await avisosDeAtraso(this.dependencias, operador, fecha)),
      ],
    };
  }

  /** Los pasos 1 a 6 del orden de candados de §39.11. */
  private async preparar(operador: Operador, peticion: PeticionDeReparto): Promise<RepartoPreparado> {
    const { jornadas, cuadrillas } = this.dependencias;
    const { jornadaId, solicitud, permisos } = peticion;
    const jornada = await jornadaParaCambiar(jornadas, jornadaId);
    jornada.exigirRepartible();
    const { repartidaEn, cuadrillaId, fecha } = jornada.instantanea();
    if (!mismaVersion(solicitud.repartidaEn, repartidaEn)) throw new RepartoCambiado();
    const cuadrilla = await cuadrillaExistente(cuadrillas, cuadrillaId);
    const partes = solicitud.asistentes.map((a) => ({ ...a, trabajadorId: a.trabajadorId ?? null }));
    exigirQueCuadre(jornada, partes);
    const antes = await this.leerYEsperarPlanillas(operador, { jornada, cuadrilla, peticion });
    const datos = { asistentes: solicitud.asistentes, cuadrilla: cuadrilla.instantanea(), fecha, permisos };
    const personas = await darDeAltaALasNuevas(this.dependencias, operador, datos);
    const ids = personas.map(({ trabajadorId }) => trabajadorId);
    await this.dependencias.reparto.bloquearPersonas(ids);
    const condiciones = await condicionesDe(this.dependencias, ids, fecha);
    exigirQueNadieCambiara(antes, condiciones);
    return { jornada, cuadrilla, personas, condiciones };
  }

  /**
   * Lee las condiciones, rechaza a los de otro grupo si así se configuró y espera a quien calcula las planillas del
   * reparto anterior y del nuevo: todas juntas, antes de bloquear a las personas.
   */
  private async leerYEsperarPlanillas(
    operador: Operador,
    { jornada, cuadrilla, peticion }: Pick<RepartoPreparado, 'jornada' | 'cuadrilla'> & { peticion: PeticionDeReparto },
  ): Promise<Map<string, CondicionDelReparto>> {
    const { politicas, delReparto } = this.dependencias;
    const { grupoDePagoId, fecha } = jornada.instantanea();
    const ids = peticion.solicitud.asistentes.flatMap((a) => (a.trabajadorId ? [a.trabajadorId] : []));
    const condiciones = await condicionesDe(this.dependencias, ids, fecha);
    const ajenos = ids.filter((id) => condiciones.get(id)!.grupoDePagoId !== grupoDePagoId);
    if (ajenos.length > 0 && (await politicas.personasDeOtroGrupo(operador)) === 'rechazar') {
      const nombres = await delReparto.nombres(ajenos);
      throw new AsistenteDeOtroGrupo(ajenos.map((id) => nombres.get(id) ?? ''));
    }
    const hayNuevas = peticion.solicitud.asistentes.some(({ personaNueva }) => personaNueva);
    await this.esperarPlanillas(jornada, [
      ...[...condiciones.values()].map((c) => c.grupoDePagoId),
      // Quien se da de alta entra al grupo de la cuadrilla.
      ...(hayNuevas ? [cuadrilla.instantanea().grupoDePagoId!] : []),
    ]);
    return condiciones;
  }

  private async esperarPlanillas(jornada: JornadaDeCuadrilla, gruposDelNuevo: string[]): Promise<void> {
    const { reparto, consultas } = this.dependencias;
    const { grupoDePagoId, fecha } = jornada.instantanea();
    const anteriores = await reparto.gruposDeSusNovedades(jornada.id.valor);
    await consultas.planillasDeLaFecha([...new Set([grupoDePagoId!, ...anteriores, ...gruposDelNuevo])], fecha);
  }
}
