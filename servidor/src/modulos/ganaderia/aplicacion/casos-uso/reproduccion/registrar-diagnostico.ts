import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Diagnostico } from '../../../dominio/diagnostico.js';
import { DiagnosticoInvalido, ServicioNoCorresponde } from '../../../dominio/errores-de-reproduccion.js';
import { fechaProbableDeParto } from '../../../dominio/fecha-probable-de-parto.js';
import { parametroDeEspecie } from '../../../dominio/parametros-de-especie.js';
import type { Especie } from '../../../dominio/especies.js';
import type { DiagnosticoRegistradoDto, SolicitudDeDiagnostico } from '../../dto/reproduccion.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { servicioExistente, type DependenciasDeReproduccion } from './dependencias-de-reproduccion.js';
import { idDelReintento, prepararEventoDeHembra } from './preparar-evento-de-hembra.js';

export class RegistrarDiagnostico {
  constructor(private readonly dependencias: DependenciasDeReproduccion) {}

  /**
   * Registra el diagnóstico de preñez de una hembra. Si está preñada calcula y guarda la fecha probable de parto con la
   * gestación de su especie. Con `claveDeCaptura`, repetir la misma solicitud devuelve el diagnóstico ya creado.
   * @throws RecursoNoEncontrado si la hembra, el servicio o la jornada no existen o el operador no los ve.
   * @throws DiagnosticoInvalido, ServicioNoCorresponde, FechaFutura, EventoFueraDeLaVida, EventoSoloParaHembras,
   *   EspecieSinReproduccion o AnimalDadoDeBaja si no cumple las reglas.
   * @throws JornadaCerrada o JornadaInvalida si la jornada no admite el diagnóstico.
   * @throws ClaveDeCapturaReutilizada si la clave ya creó otro diagnóstico.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeDiagnostico): Promise<DiagnosticoRegistradoDto> {
    const { unidadDeTrabajo, diagnosticos, consultasDeDiagnosticos, animales } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await animalExistente(animales, solicitud.hembraId);
      const previo = await this.reintento(operador, solicitud);
      if (previo) return { diagnostico: await consultasDeDiagnosticos.obtener(previo), repetido: true };
      const hembra = await prepararEventoDeHembra(this.dependencias, operador, {
        ...solicitud,
        nombre: 'El diagnóstico',
      });
      await this.exigirServicioDeLaHembra(solicitud);
      const fechaProbable = await this.fechaProbable(operador, hembra.instantanea().especie, solicitud);
      const diagnostico = Diagnostico.registrar(Identificador.desde(operador.empresaId), solicitud.hembraId, {
        ...solicitud,
        fechaProbableDeParto: fechaProbable,
      });
      if (!(await diagnosticos.agregar(diagnostico))) return this.alChocar(operador, solicitud);
      return { diagnostico: await consultasDeDiagnosticos.obtener(diagnostico.id.valor), repetido: false };
    });
  }

  private async reintento(operador: Operador, solicitud: SolicitudDeDiagnostico): Promise<string | null> {
    if (solicitud.claveDeCaptura === null) return null;
    const guardado = await this.dependencias.diagnosticos.buscarPorClave(solicitud.claveDeCaptura);
    if (!guardado) return null;
    const { diagnostico, registradoPor } = guardado;
    return idDelReintento(
      { id: diagnostico.id.valor, registradoPor, coincide: diagnostico.coincideCon(solicitud) },
      operador.usuarioId,
    );
  }

  private async alChocar(operador: Operador, solicitud: SolicitudDeDiagnostico): Promise<DiagnosticoRegistradoDto> {
    const previo = await this.reintento(operador, solicitud);
    if (!previo) throw new ClaveDeCapturaReutilizada();
    return { diagnostico: await this.dependencias.consultasDeDiagnosticos.obtener(previo), repetido: true };
  }

  /** El servicio ligado debe ser de la misma hembra y no posterior al diagnóstico. */
  private async exigirServicioDeLaHembra({ servicioId, hembraId, fecha }: SolicitudDeDiagnostico): Promise<void> {
    if (servicioId === null) return;
    const servicio = (await servicioExistente(this.dependencias.servicios, servicioId)).instantanea();
    if (servicio.hembraId !== hembraId || servicio.fecha > fecha)
      throw new ServicioNoCorresponde('El servicio es de otra hembra o es posterior al diagnóstico.');
  }

  /** Solo la preñada tiene fecha probable: el día del diagnóstico más lo que falta de la gestación de su especie. */
  private async fechaProbable(
    operador: Operador,
    especie: Especie,
    { resultado, fecha, diasDeGestacion }: SolicitudDeDiagnostico,
  ): Promise<string | null> {
    if (resultado !== 'prenada' || diasDeGestacion === null) return null;
    const configurado = await this.dependencias.configuracion.parametro(operador, 'diasDeGestacion');
    const gestacion = parametroDeEspecie('diasDeGestacion', especie, configurado);
    if (gestacion === null) throw new DiagnosticoInvalido('La especie no tiene días de gestación definidos.');
    return fechaProbableDeParto({
      fechaDelDiagnostico: fecha,
      diasDeGestacionAlDiagnostico: diasDeGestacion,
      diasDeGestacionDeLaEspecie: gestacion,
    });
  }
}
