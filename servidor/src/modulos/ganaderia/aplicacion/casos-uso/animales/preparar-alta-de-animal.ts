import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AnimalNuevo } from '../../../dominio/animal.js';
import { categoriaDeAlta } from '../../../dominio/categoria-propuesta.js';
import { CategoriaObligatoria, ParcelaDeOtraLocalidad, ParcelaInactiva } from '../../../dominio/errores-de-animales.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { fierroDelAnimalValido } from '../../../dominio/fierro-del-animal.js';
import { exigirEspecieConAnimales, exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import { exigirPotrero } from '../../../dominio/potrero-obligatorio.js';
import type { DatosDePropiedad } from '../../../dominio/propiedad.js';
import type { AvisoDeAnimal } from '../../dto/animal.dto.js';
import type { SolicitudDeAltaDeAnimal } from '../../dto/solicitudes-de-animal.dto.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';
import { propiedadResuelta } from './propiedad-del-animal.js';
import { exigirReferenciasDelAnimal, umbralesDeLaEspecie } from './referencias-del-animal.js';

/** Lo que sale de revisar un alta: el animal listo para crear, su propiedad inicial y lo que conviene avisar. */
export interface AltaPreparada {
  nuevo: AnimalNuevo;
  propiedad: DatosDePropiedad;
  avisos: AvisoDeAnimal[];
}

/**
 * Revisa lo que llega del cliente contra lo que el operador puede ver y arma el animal del dominio: la finca, el
 * potrero, la raza, la madre, el padre, el fierro y el tercero se leen por su repositorio (existan o no en otra finca
 * o cuenta, el error es el mismo) y las fechas no son futuras. Corre dentro de la unidad de trabajo.
 */
export class PrepararAltaDeAnimal {
  constructor(private readonly dependencias: DependenciasDeAnimales) {}

  async ejecutar(operador: Operador, solicitud: SolicitudDeAltaDeAnimal): Promise<AltaPreparada> {
    const { reloj, configuracion, localidades, fierros } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    exigirFechaNoFutura(solicitud.fechaDeAlta, hoy, 'Fecha de alta');
    exigirFechaNoFutura(solicitud.fechaDeNacimiento, hoy, 'Fecha de nacimiento');
    exigirEspecieUsable(solicitud.especie, await configuracion.especiesHabilitadas(operador));
    exigirEspecieConAnimales(solicitud.especie);
    await localidades.exigir(solicitud.localidadId);
    await exigirReferenciasDelAnimal(this.dependencias, solicitud, solicitud.especie);
    const fierro = fierroDelAnimalValido(solicitud, false);
    if (fierro.fierroId !== null) await fierros.obtener(fierro.fierroId);
    const propiedad = await propiedadResuelta(this.dependencias, solicitud);
    const avisos = await this.avisosDelPotrero(operador, solicitud);
    const categoria = await this.categoria(operador, solicitud);
    return { nuevo: armarAnimal(solicitud, categoria, propiedad), propiedad, avisos };
  }

  /**
   * El potrero debe ser de la finca del animal y estar activo; si no es de pastoreo, solo se avisa. Sin potrero,
   * solo pasa si la empresa no lo pide.
   */
  private async avisosDelPotrero(operador: Operador, solicitud: SolicitudDeAltaDeAnimal): Promise<AvisoDeAnimal[]> {
    if (solicitud.parcelaId === null) {
      const obligatorio = await this.dependencias.configuracion.potreroObligatorio(operador);
      exigirPotrero(null, obligatorio, 'parcelaId');
      return [];
    }
    const potrero = await this.dependencias.parcelas.potreroEnFecha(
      operador,
      solicitud.parcelaId,
      solicitud.fechaDeAlta,
    );
    if (potrero.localidadId !== solicitud.localidadId)
      throw new ParcelaDeOtraLocalidad('El potrero elegido es de otra finca.');
    if (!potrero.activa) throw new ParcelaInactiva('El potrero elegido está inactivo.');
    if (potrero.uso === 'pastoreo') return [];
    const mensaje = `El potrero «${potrero.nombre}» no está dedicado al pastoreo en esa fecha. Si solo entran a comer rastrojo, puede seguir.`;
    return [{ codigo: 'potrero_sin_pastoreo', mensaje }];
  }

  /** La que dio el usuario o, si no dio ninguna, la que propone el dominio por la edad que tenía a la fecha de alta. */
  private async categoria(operador: Operador, solicitud: SolicitudDeAltaDeAnimal): Promise<string> {
    if (solicitud.categoria !== null) return solicitud.categoria;
    const umbrales = await umbralesDeLaEspecie(this.dependencias.configuracion, operador, solicitud.especie);
    const propuesta = categoriaDeAlta({ ...solicitud, hoy: solicitud.fechaDeAlta }, umbrales);
    if (propuesta === null) throw new CategoriaObligatoria('Elija la categoría o escriba la fecha de nacimiento.');
    return propuesta;
  }
}

function armarAnimal(solicitud: SolicitudDeAltaDeAnimal, categoria: string, propiedad: DatosDePropiedad): AnimalNuevo {
  const { fierroId, fierroAjeno, loteId, propietarioId, propietario, porcentajePropio, ...conPeso } = solicitud;
  const { pesoAlAltaKg, metodoDelPesoAlAlta, ...datos } = conPeso;
  const origen = propiedad.propiedad === 'de_tercero' ? 'recibido_de_tercero' : solicitud.origen;
  return { ...datos, categoria, propiedad: propiedad.propiedad, origen };
}
