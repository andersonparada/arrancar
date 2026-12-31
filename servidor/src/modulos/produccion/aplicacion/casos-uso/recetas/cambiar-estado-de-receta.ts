import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import { articuloDe, ultimaPublicada, type Receta, type Version } from '../../../dominio/receta.js';
import { contenidoDe } from '../../puertos/repositorio-de-recetas.js';
import type { RecetaDto, VistaDeRecetas } from '../../dto/receta.dto.js';
import { recetaParaCambiar, RECURSO_DE_RECETAS, type DependenciasDeRecetas } from './dependencias-de-recetas.js';
import { avisosDeProductos } from './avisos-de-productos.js';
import { recetaParaVer } from './recortar-receta.js';
import { exigirSePuedeHacerAsi, revisarEncaje } from './revisar-encaje.js';

interface Pedido {
  recetaId: string;
  activa: boolean;
  vista: VistaDeRecetas;
  /** Quien reactiva tiene `cuentas-por-cobrar.productos.editar`. */
  puedeEditarProductos?: boolean;
}

/** La receta y, si hay algo que decir de sus productos, los avisos. */
type RecetaConAvisos = RecetaDto & { avisos?: string[] };

/** Inactiva o reactiva una receta. Al reactivar, lo publicado vuelve a pasar las revisiones de publicar. */
export class CambiarEstadoDeReceta {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /** @throws RecursoNoEncontrado, RecetaCircular, RecetaAlVenderDentroDeOtra, AlVenderNoDisponible, ValorUnicoRepetido. */
  ejecutar(operador: Operador, pedido: Pedido): Promise<RecetaConAvisos> {
    const { recetaId, activa, vista } = pedido;
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const receta = await recetaParaCambiar(repositorio, recetaId);
      let avisos: string[] = [];
      if (receta.activa !== activa) {
        const anterior = await consultas.obtener(recetaId);
        avisos = await this.cambiar(operador, receta, pedido);
        await auditarCambioDeEstado(auditoria, {
          ...{ recurso: RECURSO_DE_RECETAS, registroId: recetaId, anterior },
          ...{ activoAntes: receta.activa, activoDespues: activa },
        });
      }
      const dto = recetaParaVer(await consultas.obtener(recetaId), vista);
      return avisos.length === 0 ? dto : { ...dto, avisos };
    });
  }

  /** @returns lo que hay que decir de los productos al reactivar algo que se hace al vender. */
  private async cambiar(operador: Operador, receta: Receta, pedido: Pedido): Promise<string[]> {
    const { repositorio, inventario, ventas } = this.dependencias;
    const { activa, puedeEditarProductos: aplicar = false } = pedido;
    const publicada = ultimaPublicada(await repositorio.versiones(receta.id));
    if (activa) await this.revisarQuePuedaVolver(operador, receta, publicada);
    await repositorio.guardar({ ...receta, activa });
    if (!publicada || receta.seHace !== 'al_vender') return [];
    const articuloId = articuloDe(receta);
    await inventario.marcarSiLlevaExistencia(operador, articuloId, !activa);
    return activa ? avisosDeProductos(ventas, operador, { articuloId, seHace: 'al_vender', aplicar }) : [];
  }

  private async revisarQuePuedaVolver(operador: Operador, receta: Receta, publicada: Version | null): Promise<void> {
    await exigirSePuedeHacerAsi(this.dependencias, operador, receta);
    if (!publicada) return;
    const desde = await this.dependencias.reloj.hoy(operador);
    await revisarEncaje(this.dependencias, { receta, version: contenidoDe(publicada), desde });
  }
}
