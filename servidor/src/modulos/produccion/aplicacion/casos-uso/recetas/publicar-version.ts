import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SinBorrador } from '../../../dominio/errores.js';
import { borradorDe, exigirActiva } from '../../../dominio/receta.js';
import { revisarPublicacion } from '../../../dominio/revision-de-version.js';
import { contenidoDe } from '../../puertos/repositorio-de-recetas.js';
import type { RecetaDto, VistaDeRecetas } from '../../dto/receta.dto.js';
import { recetaParaCambiar, RECURSO_DE_RECETAS, type DependenciasDeRecetas } from './dependencias-de-recetas.js';
import { recetaParaVer } from './recortar-receta.js';
import { revisarConInventario } from './revisar-con-inventario.js';
import { exigirSePuedeHacerAsi, revisarEncaje } from './revisar-encaje.js';

interface Pedido {
  recetaId: string;
  vigenteDesde: string;
  vista: VistaDeRecetas;
}

export class PublicarVersion {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /**
   * El borrador pasa a regir desde la fecha dada. Lo que se hace al vender deja de llevar existencia.
   * @throws RecursoNoEncontrado, RecetaInactiva, SinBorrador, RecetaInvalida, VigenciaInvalida, RecetaCircular,
   * RecetaAlVenderDentroDeOtra, AlVenderNoDisponible, IngredienteMuyPequeno, UnidadSinConversion.
   */
  ejecutar(operador: Operador, { recetaId, vigenteDesde, vista }: Pedido): Promise<RecetaDto> {
    const { unidadDeTrabajo, repositorio, consultas, inventario, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const receta = await recetaParaCambiar(repositorio, recetaId);
      exigirActiva(receta);
      const versiones = await repositorio.versiones(recetaId);
      const borrador = borradorDe(versiones);
      if (!borrador) throw new SinBorrador();
      const version = contenidoDe(borrador);
      revisarPublicacion({ borrador: version, seHace: receta.seHace, versiones, vigenteDesde });
      await exigirSePuedeHacerAsi(this.dependencias, operador, receta);
      await revisarConInventario(inventario, operador, { version, productoId: receta.articuloId });
      await revisarEncaje(this.dependencias, { receta, version, desde: vigenteDesde });
      const anterior = await consultas.obtener(recetaId);
      await repositorio.publicar(borrador.id, vigenteDesde);
      if (receta.seHace === 'al_vender') {
        await inventario.marcarSiLlevaExistencia(operador, receta.articuloId, false);
      }
      await auditoria.registrar({ recurso: RECURSO_DE_RECETAS, registroId: recetaId, accion: 'publicar', anterior });
      return recetaParaVer(await consultas.obtener(recetaId), vista);
    });
  }
}
