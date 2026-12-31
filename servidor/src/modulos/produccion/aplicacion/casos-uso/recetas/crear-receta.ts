import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Receta, Version } from '../../../dominio/receta.js';
import { revisarBorrador } from '../../../dominio/revision-de-version.js';
import type { RecetaDto, SolicitudDeReceta, VistaDeRecetas } from '../../dto/receta.dto.js';
import type { DependenciasDeRecetas } from './dependencias-de-recetas.js';
import { montosSegunLaVista, recetaParaVer } from './recortar-receta.js';
import { revisarConInventario } from './revisar-con-inventario.js';
import { exigirSePuedeHacerAsi } from './revisar-encaje.js';

export class CrearReceta {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /**
   * Crea la receta con su primera versión en borrador: no rige hasta publicarla.
   * @throws AccesoDenegado, AlVenderNoDisponible, RecetaInvalida, ElementoInactivo, UnidadSinConversion, ValorUnicoRepetido.
   */
  ejecutar(
    operador: Operador,
    { solicitud, vista }: { solicitud: SolicitudDeReceta; vista: VistaDeRecetas },
  ): Promise<RecetaDto> {
    const { unidadDeTrabajo, repositorio, consultas, inventario } = this.dependencias;
    const { version: escrita, ...datos } = solicitud;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.bloquearRecetas();
      await exigirSePuedeHacerAsi(this.dependencias, operador, datos);
      const contenido = montosSegunLaVista(escrita, null, vista);
      revisarBorrador(contenido, datos.seHace);
      await revisarConInventario(inventario, operador, { version: contenido, productoId: datos.articuloId });
      const id = Identificador.nuevo().valor;
      const receta: Receta = { ...datos, id, rinde: 'un_producto', copiadaDeId: null, activa: true };
      const primera: Version = {
        ...contenido,
        ...{ id: Identificador.nuevo().valor, recetaId: receta.id, numero: 1 },
        ...{ estado: 'borrador' as const, vigenteDesde: null },
      };
      await repositorio.agregar(receta, operador.empresaId);
      await repositorio.guardarBorrador(primera, operador.empresaId);
      return recetaParaVer(await consultas.obtener(receta.id), vista);
    });
  }
}
