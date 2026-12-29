import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import { ultimaPublicada, type Receta } from '../../../dominio/receta.js';
import { contenidoDe } from '../../puertos/repositorio-de-recetas.js';
import type { RecetaDto, VistaDeRecetas } from '../../dto/receta.dto.js';
import { recetaParaCambiar, RECURSO_DE_RECETAS, type DependenciasDeRecetas } from './dependencias-de-recetas.js';
import { recetaParaVer } from './recortar-receta.js';
import { exigirSePuedeHacerAsi, revisarEncaje } from './revisar-encaje.js';

interface Pedido {
  recetaId: string;
  activa: boolean;
  vista: VistaDeRecetas;
}

/** Inactiva o reactiva una receta. Al reactivar, lo publicado vuelve a pasar las revisiones de publicar. */
export class CambiarEstadoDeReceta {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /** @throws RecursoNoEncontrado, RecetaCircular, RecetaAlVenderDentroDeOtra, AlVenderNoDisponible, ValorUnicoRepetido. */
  ejecutar(operador: Operador, { recetaId, activa, vista }: Pedido): Promise<RecetaDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const receta = await recetaParaCambiar(repositorio, recetaId);
      if (receta.activa !== activa) {
        const anterior = await consultas.obtener(recetaId);
        await this.cambiar(operador, receta, activa);
        await auditarCambioDeEstado(auditoria, {
          ...{ recurso: RECURSO_DE_RECETAS, registroId: recetaId, anterior },
          ...{ activoAntes: receta.activa, activoDespues: activa },
        });
      }
      return recetaParaVer(await consultas.obtener(recetaId), vista);
    });
  }

  private async cambiar(operador: Operador, receta: Receta, activa: boolean): Promise<void> {
    const { repositorio, inventario, reloj } = this.dependencias;
    const publicada = ultimaPublicada(await repositorio.versiones(receta.id));
    if (activa) {
      await exigirSePuedeHacerAsi(this.dependencias, operador, receta);
      if (publicada) {
        const desde = await reloj.hoy(operador);
        await revisarEncaje(this.dependencias, { receta, version: contenidoDe(publicada), desde });
      }
    }
    await repositorio.guardar({ ...receta, activa });
    if (publicada && receta.seHace === 'al_vender') {
      await inventario.marcarSiLlevaExistencia(operador, receta.articuloId, !activa);
    }
  }
}
