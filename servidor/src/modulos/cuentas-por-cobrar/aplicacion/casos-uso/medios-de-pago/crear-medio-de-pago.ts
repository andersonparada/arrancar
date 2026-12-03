import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { MedioDePago } from '../../../dominio/medio-de-pago.js';
import { datosDeMedioDePago } from '../../datos-de-medio-de-pago.js';
import type { MedioDePagoDto, SolicitudDeMedioDePago } from '../../dto/medio-de-pago.dto.js';
import type { DependenciasDeMediosDePago } from './dependencias-de-medios-de-pago.js';
import { SembrarMediosDePago } from './sembrar-medios-de-pago.js';

export class CrearMedioDePago {
  constructor(private readonly dependencias: DependenciasDeMediosDePago) {}

  /**
   * @throws MedioDePagoInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeMedioDePago): Promise<MedioDePagoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const medioDePago = MedioDePago.crear(Identificador.desde(operador.empresaId), datosDeMedioDePago(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await new SembrarMediosDePago(this.dependencias).ejecutar(operador);
      await repositorio.agregar(medioDePago);
      return consultas.obtener(medioDePago.id.valor);
    });
  }
}
