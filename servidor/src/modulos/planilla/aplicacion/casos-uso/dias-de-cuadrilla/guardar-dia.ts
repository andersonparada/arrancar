import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirEnvioCoherente } from '../../../dominio/dias-de-cuadrilla/forma-del-envio.js';
import type { PermisosDelDia, RespuestaDeDia, SolicitudDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import { anotarElDia } from './anotar-el-dia.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { nuevoId } from './filas-del-dia.js';
import { leerFormas } from './leer-para-guardar.js';
import { vinieronComoSeProponia } from './propuesta-del-dia.js';
import { anotacionDe, cuadrillaDelDia, exigirQueSePuedaAnotar, type CuadrillaDelDia } from './revisar-el-dia.js';

/** La huella de lo enviado sin la clave: con la misma clave, otro contenido no se da por guardado. */
const resumenDe = ({ claveDeIdempotencia, ...contenido }: SolicitudDeDia): string =>
  createHash('sha256').update(JSON.stringify(contenido)).digest('hex');

export class GuardarDiaDeCuadrilla {
  constructor(private readonly dependencias: DependenciasDeDias) {}

  /**
   * Anota el día entero en una sola transacción: altas, asistencias, labores, renglones, lo que se le paga a cada
   * persona y lo que queda pendiente o por revisar. Con la misma clave, un reintento devuelve lo que respondió la primera
   * vez.
   * @throws DiaNoSePuedeGuardar, ClaveConOtroContenido, RecursoNoEncontrado, AccesoDenegado, JornadaEnFechaFutura…
   */
  ejecutar(
    operador: Operador,
    { solicitud, permisos }: { solicitud: SolicitudDeDia; permisos: PermisosDelDia },
  ): Promise<RespuestaDeDia> {
    const { unidadDeTrabajo, operaciones } = this.dependencias;
    const { empresaId, usuarioId } = operador;
    const identidad = { empresaId, usuarioId, clave: solicitud.claveDeIdempotencia, operacion: 'dia_de_cuadrilla' };
    return unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(operaciones, { ...identidad, resumen: resumenDe(solicitud) }, () =>
        this.guardar(operador, { solicitud, permisos }),
      ),
    );
  }

  private async guardar(
    operador: Operador,
    { solicitud, permisos }: { solicitud: SolicitudDeDia; permisos: PermisosDelDia },
  ): Promise<RespuestaDeDia> {
    exigirEnvioCoherente(solicitud);
    const cuadrilla = await cuadrillaDelDia(this.dependencias, operador, solicitud);
    await exigirQueSePuedaAnotar(this.dependencias, solicitud);
    const formas = await leerFormas(this.dependencias, solicitud);
    const diaId = await this.abrirElDia(operador, { solicitud, cuadrilla });
    const dia = { solicitud, permisos, cuadrilla, formas, diaId };
    const respuesta = await anotarElDia(this.dependencias, operador, dia);
    await this.descartarElBorrador(operador, solicitud);
    return respuesta;
  }

  private async abrirElDia(
    operador: Operador,
    { solicitud, cuadrilla }: { solicitud: SolicitudDeDia; cuadrilla: CuadrillaDelDia },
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

  private descartarElBorrador(
    { empresaId, usuarioId }: Operador,
    { cuadrillaId, localidadId, fecha }: SolicitudDeDia,
  ): Promise<void> {
    return this.dependencias.borradores.descartar({ empresaId, usuarioId, cuadrillaId, localidadId, fecha });
  }
}
