import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import { Lote } from '../../../dominio/lote.js';
import { datosDeLote } from '../../datos-de-lote.js';
import type { LoteDto, SolicitudDeLote } from '../../dto/lote.dto.js';
import type { DependenciasDeLotes } from './dependencias-de-lotes.js';
import { exigirInstalacionDelLote } from './instalacion-del-lote.js';
import { conPropietario } from './propietario-del-lote.js';

export class CrearLote {
  constructor(private readonly dependencias: DependenciasDeLotes) {}

  /**
   * @throws RecursoNoEncontrado si la finca no existe o el operador no la ve.
   * @throws EspecieNoHabilitada, FechaFutura o LoteInvalido si no cumple las reglas.
   * @throws InstalacionDeOtraFinca o InstalacionInactiva si la instalación elegida no sirve.
   * @throws RecursoDuplicado si el código ya lo usa otro lote.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeLote): Promise<LoteDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj, configuracion, localidades, terceros } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fechaDeInicio, await reloj.hoy(operador), 'Fecha de inicio');
      exigirEspecieUsable(solicitud.especie, await configuracion.especiesHabilitadas(operador));
      await localidades.exigir(solicitud.localidadId);
      await exigirInstalacionDelLote(this.dependencias.instalaciones, solicitud);
      const datos = datosDeLote(await conPropietario(terceros, solicitud));
      const lote = Lote.crear(Identificador.desde(operador.empresaId), datos);
      await repositorio.agregar(lote);
      return consultas.obtener(lote.id.valor);
    });
  }
}
