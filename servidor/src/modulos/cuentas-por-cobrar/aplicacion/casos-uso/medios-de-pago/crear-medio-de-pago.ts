import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { MedioDePago } from '../../../dominio/medio-de-pago.js';
import { datosDeMedioDePago } from '../../datos-de-medio-de-pago.js';
import type { MedioDePagoDto, SolicitudDeMedioDePago } from '../../dto/medio-de-pago.dto.js';
import type { DependenciasDeMediosDePago } from '../../apoyo/medios-de-pago/dependencias-de-medios-de-pago.js';
import { SembrarMediosDePago } from '../../apoyo/medios-de-pago/sembrar-medios-de-pago.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class CrearMedioDePago extends CasoDeUsoConFuncion<SolicitudDeMedioDePago, MedioDePagoDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeMediosDePago) {
    super(dependencias.guardia);
  }

  /**
   * @throws MedioDePagoInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeMedioDePago): Promise<MedioDePagoDto> {
    const { repositorio, consultas } = this.dependencias;
    const medioDePago = MedioDePago.crear(Identificador.desde(operador.empresaId), datosDeMedioDePago(solicitud));
    await new SembrarMediosDePago(this.dependencias).ejecutar(operador);
    await repositorio.agregar(medioDePago);
    return consultas.obtener(medioDePago.id.valor);
  }
}
