import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import { datosDeGrupoDePago } from '../../datos-de-grupo-de-pago.js';
import type { GrupoDePagoDto, SolicitudDeGrupoDePago } from '../../dto/grupo-de-pago.dto.js';
import { auditarAsignacionesAlGuardar } from './auditar-asignaciones-al-guardar.js';
import type { DependenciasDeGruposDePago } from './dependencias-de-grupos-de-pago.js';

export class CrearGrupoDePago {
  constructor(private readonly dependencias: DependenciasDeGruposDePago) {}

  /**
   * @throws GrupoDePagoInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeGrupoDePago): Promise<GrupoDePagoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const grupoDePago = GrupoDePago.crear(Identificador.desde(operador.empresaId), datosDeGrupoDePago(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.agregar(grupoDePago);
      await auditarAsignacionesAlGuardar(this.dependencias, { operador, grupoDePago, antes: [] });
      return consultas.obtener(grupoDePago.id.valor);
    });
  }
}
