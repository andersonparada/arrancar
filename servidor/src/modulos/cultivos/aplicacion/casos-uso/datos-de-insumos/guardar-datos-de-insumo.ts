import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { validarDatosDeInsumo, type DatosDeInsumo } from '../../../dominio/datos-de-insumo.js';
import type { DatosDeInsumoDto } from '../../dto/datos-de-insumo.dto.js';
import type { DependenciasDeDatosDeInsumos } from './dependencias-de-datos-de-insumos.js';

/** Quita el nombre del artículo para comparar solo lo que el usuario escribió. */
function escrito({ articuloNombre, ...datos }: DatosDeInsumoDto): DatosDeInsumo {
  return datos;
}

export class GuardarDatosDeInsumo {
  constructor(private readonly dependencias: DependenciasDeDatosDeInsumos) {}

  /**
   * Crea los datos del insumo o reemplaza los que tenía. Si ya existían y cambió algún dato, queda constancia con el
   * antes y el después: la carencia sostiene la inocuidad (§5.5).
   * @throws RecursoNoEncontrado si el artículo no existe o no es de la empresa.
   * @throws DatosDeInsumoInvalidos si algún dato no cumple las reglas.
   */
  async ejecutar(operador: Operador, datos: DatosDeInsumo): Promise<DatosDeInsumoDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    const validos = validarDatosDeInsumo(datos);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await consultas.exigirArticulo(validos.articuloId);
      const anterior = await consultas.obtener(validos.articuloId);
      await repositorio.guardar(operador.empresaId, validos);
      const actual = (await consultas.obtener(validos.articuloId))!;
      if (anterior && JSON.stringify(escrito(anterior)) !== JSON.stringify(escrito(actual)))
        await auditoria.registrar({
          recurso: 'cultivos.datos-de-insumos',
          registroId: validos.articuloId,
          accion: 'corregir',
          anterior: { antes: anterior, despues: actual },
        });
      return actual;
    });
  }
}
