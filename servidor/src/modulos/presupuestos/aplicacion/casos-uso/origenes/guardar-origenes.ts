import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrigenesDto, SolicitudDeOrigenes } from '../../dto/origenes.dto.js';
import type { OrigenesLigados } from '../../puertos/repositorio-origenes.js';
import { rubroExistente } from '../rubros/dependencias-de-rubros.js';
import { describirOrigenes, origenesVisibles, type DependenciasDeOrigenes } from './dependencias-de-origenes.js';
import { origenesValidados } from './validar-origenes.js';

interface CambioDeOrigenes {
  rubroId: string;
  solicitud: SolicitudDeOrigenes;
}

const iguales = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));
const sinCambios = (a: OrigenesLigados, b: OrigenesLigados) =>
  iguales(a.cuentaIds, b.cuentaIds) && iguales(a.conceptoIds, b.conceptoIds);

export class GuardarOrigenes {
  constructor(private readonly dependencias: DependenciasDeOrigenes) {}

  /**
   * @throws RecursoNoEncontrado si el rubro no existe o no es de la empresa.
   * @throws OrigenDeRubroInvalido si algo no se puede ligar al rubro.
   * @throws RecursoDuplicado si una cuenta o un concepto ya está en otro rubro.
   */
  ejecutar(operador: Operador, { rubroId, solicitud }: CambioDeOrigenes): Promise<OrigenesDto> {
    const { unidadDeTrabajo, rubros, origenes, catalogo, modulosActivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const rubro = await rubroExistente(rubros, rubroId);
      const visibles = await origenesVisibles(modulosActivos, operador);
      const actuales = await origenes.deRubro(rubroId);
      const { mide } = rubro.instantanea();
      const nuevos = await origenesValidados(catalogo, solicitud, { mide, actuales, visibles });
      if (!sinCambios(actuales, nuevos)) {
        const anterior = await describirOrigenes(catalogo, visibles, actuales);
        await origenes.reemplazar(rubro, nuevos);
        await this.auditar(rubroId, anterior, solicitud.motivo);
      }
      return describirOrigenes(catalogo, visibles, nuevos);
    });
  }

  private auditar(rubroId: string, anterior: OrigenesDto, motivo: string | null | undefined): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'presupuestos.rubros',
      registroId: rubroId,
      accion: 'corregir',
      anterior,
      motivo: motivo ?? null,
    });
  }
}
