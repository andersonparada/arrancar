import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FechaAnteriorALaVigente } from '../../../dominio/errores-de-animales.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { SolicitudDeCambioDePropiedad } from '../../dto/solicitudes-de-animal.dto.js';
import { animalExistente, type DependenciasDeAnimales } from './dependencias-de-animales.js';
import { publicarCambioDePropiedad } from './eventos-de-animales.js';
import { propiedadResuelta } from './propiedad-del-animal.js';

interface CambioDePropiedad {
  animalId: string;
  solicitud: SolicitudDeCambioDePropiedad;
}

export class CambiarPropiedad {
  constructor(private readonly dependencias: DependenciasDeAnimales) {}

  /**
   * Cierra la propiedad vigente un día antes de la fecha y abre la nueva (propio, de tercero o en sociedad); deja la
   * auditoría `corregir` con cómo estaba el animal y publica el evento.
   * @throws RecursoNoEncontrado si el animal o el tercero no existen o no se ven.
   * @throws PeriodoCerradoEnGanaderia si la fecha cae dentro del cierre de Ganadería.
   * @throws PropietarioObligatorio, PorcentajeInvalido, FechaFutura o FechaAnteriorALaVigente si no cumple las reglas.
   */
  ejecutar(operador: Operador, { animalId, solicitud }: CambioDePropiedad): Promise<FichaDeAnimalDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, reloj, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await cierre.exigirAbierto(solicitud.fecha);
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha del cambio');
      const animal = await animalExistente(repositorio, animalId);
      const anterior = await consultas.ficha(animalId);
      const nueva = await propiedadResuelta(this.dependencias, solicitud);
      await this.cambiarLaHistoria(animalId, { ...solicitud, ...nueva });
      animal.cambiarPropiedad(nueva.propiedad);
      await repositorio.guardar(animal);
      await auditoria.registrar({ recurso: 'ganaderia.animales', registroId: animalId, accion: 'corregir', anterior });
      const cambio = { fecha: solicitud.fecha, propiedadAnterior: anterior.propiedad };
      const porcentajePropio = nueva.porcentajePropio;
      await publicarCambioDePropiedad(this.dependencias, operador, { animal, cambio: { ...cambio, porcentajePropio } });
      return consultas.ficha(animalId);
    });
  }

  private async cambiarLaHistoria(animalId: string, nueva: SolicitudDeCambioDePropiedad): Promise<void> {
    const { historiales } = this.dependencias;
    const vigente = await historiales.propiedadVigente(animalId);
    if (vigente && nueva.fecha <= vigente.desde)
      throw new FechaAnteriorALaVigente(
        `La fecha debe ser posterior al ${vigente.desde}, cuando empezó la propiedad actual.`,
      );
    await historiales.cerrarPropiedadVigente(animalId, sumarDias(nueva.fecha, -1));
    await historiales.abrirPropiedad(animalId, { ...nueva, desde: nueva.fecha });
  }
}
