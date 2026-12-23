import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { diaInvalido, personaConMasDeUnDia } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import { exigirEnvioCoherente } from '../../../dominio/dias-de-cuadrilla/forma-del-envio.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { armarPlanDelDia, type PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import type { RespuestaDeDia, SolicitudDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import { avisosDelDia } from './avisos-del-dia.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { filasDeLaPersona, filasDeTarjetas, nuevoId, type DatosDeLasFilas } from './filas-del-dia.js';
import { armarPersonas, leerFormas, leerPersonas, type FormasDelDia } from './leer-para-guardar.js';
import { anotacionDe, cuadrillaDelDia, exigirQueSePuedaAnotar, type CuadrillaDelDia } from './revisar-el-dia.js';
import { vinieronComoSeProponia } from './propuesta-del-dia.js';

type Preparado = { solicitud: SolicitudDeDia; cuadrilla: CuadrillaDelDia; formas: FormasDelDia; diaId: string };
type Leido = Awaited<ReturnType<typeof leerPersonas>>;

/** Con lo ya anotado en otro lado, nadie pasa de un día por fecha (§6.6). */
function exigirTopeDeUnDia(planes: PlanDeLaPersona[], { registrado }: Leido): void {
  for (const { persona, partes, novedades } of planes) {
    if (!partes) continue;
    const pagados = novedades.reduce((n, { clase, cantidad }) => n + (clase === 'dias' ? cantidad : 0), 0);
    const yaTiene = registrado.get(persona.trabajadorId)?.dias ?? 0;
    if (yaTiene + Math.max(partes.trabajada, pagados) > DIA_ENTERO) {
      throw personaConMasDeUnDia(persona.nombre, yaTiene);
    }
  }
}

export class GuardarDiaDeCuadrilla {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /**
   * Anota el día entero en una sola transacción: asistencias, labores, renglones y lo que se le paga a cada persona. Con
   * la misma clave, un reintento devuelve lo que respondió la primera vez.
   * @throws DiaNoSePuedeGuardar, RecursoNoEncontrado, JornadaEnFechaFutura, FechaFueraDeLaCuadrilla…
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeDia): Promise<RespuestaDeDia> {
    const { unidadDeTrabajo, operaciones } = this.dependencias;
    const { empresaId, usuarioId } = operador;
    const identidad = { empresaId, usuarioId, clave: solicitud.claveDeIdempotencia, operacion: 'dia_de_cuadrilla' };
    return unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(operaciones, identidad, () => this.guardar(operador, solicitud)),
    );
  }

  private async guardar(operador: Operador, solicitud: SolicitudDeDia): Promise<RespuestaDeDia> {
    exigirEnvioCoherente(solicitud);
    const cuadrilla = await cuadrillaDelDia(this.dependencias, operador, solicitud);
    await exigirQueSePuedaAnotar(this.dependencias, solicitud);
    const formas = await leerFormas(this.dependencias, solicitud);
    const diaId = await this.abrirElDia(operador, { solicitud, cuadrilla });
    return this.anotar(operador, { solicitud, cuadrilla, formas, diaId });
  }

  private async abrirElDia(
    operador: Operador,
    { solicitud, cuadrilla }: Pick<Preparado, 'solicitud' | 'cuadrilla'>,
  ): Promise<string> {
    const { cuadrillaId, localidadId, fecha, nadieTrabajo } = solicitud;
    const { grupoDePagoId } = cuadrilla;
    const fila = {
      id: nuevoId(),
      empresaId: operador.empresaId,
      cuadrillaId,
      localidadId,
      grupoDePagoId,
      fecha,
      nadieTrabajo,
      sinCambiosDeAsistencia: await vinieronComoSeProponia(this.dependencias, solicitud, grupoDePagoId),
    };
    if (!(await this.dependencias.dias.insertar(fila))) throw anotacionDe(null);
    return fila.id;
  }

  /** Toma las planillas y las personas (en ese orden, como PL-CU), reparte y escribe cada tabla de una vez. */
  private async anotar(operador: Operador, preparado: Preparado): Promise<RespuestaDeDia> {
    const { solicitud, cuadrilla, formas, diaId } = preparado;
    const { consultas, jornadas } = this.dependencias;
    const ids = solicitud.personas.map(({ trabajadorId }) => trabajadorId);
    const antes = await consultas.condiciones(ids, solicitud.fecha);
    const grupos = [...new Set([...antes.values()].map(({ grupoDePagoId }) => grupoDePagoId))];
    const planillas = await jornadas.planillasDeLaFecha(grupos, solicitud.fecha);
    const leido = await leerPersonas(this.dependencias, operador, solicitud);
    await this.exigirElGrupo(operador, leido, cuadrilla.grupoDePagoId);
    const personas = armarPersonas(solicitud, formas, leido);
    const planes = await this.planear(operador, preparado, { personas, leido });
    exigirTopeDeUnDia(planes, leido);
    const { localidadId } = solicitud;
    const dia = { empresaId: operador.empresaId, diaId, localidadId, grupoDePagoId: cuadrilla.grupoDePagoId };
    await this.escribir(planes, { escrito: solicitud, dia, formas, condiciones: leido.condiciones });
    const datos = { personas, condiciones: leido.condiciones, planillas, fecha: solicitud.fecha };
    const avisos = await avisosDelDia(this.dependencias, operador, {
      ...datos,
      grupoDelDia: cuadrilla.grupoDePagoId,
    });
    return { diaId, version: 1, avisos, labores: [] };
  }

  private async exigirElGrupo(operador: Operador, { condiciones, nombres }: Leido, grupo: string): Promise<void> {
    if ((await this.dependencias.politicas.personasDeOtroGrupo(operador)) !== 'rechazar') return;
    const otra = [...condiciones].find(([, condicion]) => condicion.grupoDePagoId !== grupo);
    if (otra) throw diaInvalido(`${nombres.get(otra[0])?.nombre ?? 'Una persona'} cobra con otro grupo de pago.`);
  }

  private async planear(
    operador: Operador,
    { solicitud }: Preparado,
    { personas, leido }: { personas: ReturnType<typeof armarPersonas>; leido: Leido },
  ): Promise<PlanDeLaPersona[]> {
    const { cifras, politicas } = this.dependencias;
    const maxima = await cifras.parametro('jornada_total_max_horas', solicitud.fecha);
    const tarjetas = solicitud.tarjetas.map(({ modoDeCantidad, totalDelGrupo }) => ({
      modoDeCantidad,
      totalDelGrupo: totalDelGrupo === null ? null : aCentavos(totalDelGrupo),
    }));
    return armarPlanDelDia(personas, tarjetas, {
      conceptos: { horasExtra: leido.conceptos.horasExtra },
      jornadaTotalMaxima: aCentavos(maxima.valor),
      repartoDeUnidades: await politicas.repartoDeUnidades(operador),
    });
  }

  /** Las asistencias van primero (las novedades las señalan) y los renglones al final: cinco inserciones. */
  private async escribir(planes: PlanDeLaPersona[], datos: DatosDeLasFilas): Promise<void> {
    const { dias, novedades } = this.dependencias;
    const tarjetas = filasDeTarjetas(datos);
    const filas = planes.map((plan) => filasDeLaPersona(plan, tarjetas, datos));
    await dias.agregarAsistencias(filas.map(({ asistencia }) => asistencia));
    await dias.agregarTarjetas(tarjetas);
    await novedades.agregarVarias(filas.flatMap((f) => f.novedades));
    await dias.agregarRenglones(filas.flatMap((f) => f.renglones));
  }
}
