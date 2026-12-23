import type { Readable } from 'node:stream';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirPorAprobar } from '../../../dominio/ajuste.js';
import { ajusteSegunLaVista, type AjusteDto, type SolicitudDeSoporte } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { AjusteGuardado, LineaDeAjusteGuardada } from '../../puertos/repositorio-de-ajustes.js';
import { borrarSiNadieLoUsa } from '../soporte-y-factura/borrar-reemplazado.js';
import type { DependenciasDeSoporteYFactura } from '../soporte-y-factura/dependencias.js';
import { buscarBloqueando } from './aprobar-ajuste.js';
import { RECURSO_DE_AJUSTES, type DependenciasDeAjustes } from './dependencias-de-ajustes.js';

function lineaDe(ajuste: AjusteGuardado, lineaId: string): LineaDeAjusteGuardada {
  const linea = ajuste.lineas.find((candidata) => candidata.id === lineaId);
  if (!linea) throw new RecursoNoEncontrado('La línea del ajuste');
  return linea;
}

/**
 * Sube o reemplaza el archivo del soporte (acta o certificación de la denuncia) de una línea de un ajuste por aprobar:
 * el soporte completo (número y archivo) es lo que exceptúa el faltante del IVA (§6.8). Va en tres tiempos para no
 * retener una conexión mientras qpdf revisa el PDF: una unidad corta que falla rápido, la revisión fuera de toda
 * transacción y la unidad que bloquea el ajuste y guarda. Si ya había archivo, se borra
 * (salvo que otra línea lo use) y la auditoría lo anota.
 */
export class SubirSoporteDeAjuste {
  constructor(private readonly dependencias: DependenciasDeSoporteYFactura) {}

  /**
   * @throws RecursoNoEncontrado si el ajuste o la línea no existen o no se ven.
   * @throws AjusteNoPorAprobar si el ajuste ya no está por aprobar (qpdf ni se llama).
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si no se acepta el archivo.
   */
  async ejecutar(operador: Operador, pedido: SolicitudDeSoporte, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo, soportes, consultasDeAjustes } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, () => this.cargarPorAprobar(pedido, false));
    const revisado = await soportes.revisar(operador, pedido.contenido, pedido.nombre);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { ajuste, linea } = await this.cargarPorAprobar(pedido, true);
      const guardado = await soportes.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_AJUSTES });
      await this.dependencias.ajustes.ponerSoporte(linea.id, guardado.id);
      await borrarSiNadieLoUsa(this.dependencias, { anterior: linea.soporteArchivoId });
      await this.dependencias.auditoria.registrar({
        recurso: RECURSO_DE_AJUSTES,
        registroId: ajuste.id,
        accion: 'adjuntar',
        anterior: { lineaId: linea.id, habiaArchivo: linea.soporteArchivoId !== null },
      });
      return ajusteSegunLaVista(await consultasDeAjustes.obtener(ajuste.id), vista);
    });
  }

  private async cargarPorAprobar(pedido: SolicitudDeSoporte, bloqueando: boolean) {
    const ajuste = bloqueando
      ? await buscarBloqueando(this.dependencias, pedido.ajusteId)
      : await this.buscar(pedido.ajusteId);
    exigirPorAprobar(ajuste.estado);
    return { ajuste, linea: lineaDe(ajuste, pedido.lineaId) };
  }

  private async buscar(ajusteId: string): Promise<AjusteGuardado> {
    const ajuste = await this.dependencias.ajustes.buscar(ajusteId);
    if (!ajuste) throw new RecursoNoEncontrado('El ajuste');
    return ajuste;
  }
}

/** El archivo listo para servirse, con un nombre armado por el servidor (nunca el que trajo el usuario). */
export interface SoporteAbierto {
  nombre: string;
  tipoMime: string;
  tamanoBytes: number;
  contenido: Readable;
}

const EXTENSIONES: Record<string, string> = { 'application/pdf': 'pdf', 'image/webp': 'webp' };

/** Abre el soporte de una línea (también de un ajuste ya resuelto); solo se llega a él por aquí, con `ajustes.ver`. */
export class AbrirSoporteDeAjuste {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  /** @throws RecursoNoEncontrado si el ajuste o la línea no existen, no se ven o no tienen archivo. */
  ejecutar(operador: Operador, pedido: { ajusteId: string; lineaId: string }): Promise<SoporteAbierto> {
    const { unidadDeTrabajo, ajustes, soportes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ajuste = await ajustes.buscar(pedido.ajusteId);
      if (!ajuste) throw new RecursoNoEncontrado('El ajuste');
      const { soporteArchivoId } = lineaDe(ajuste, pedido.lineaId);
      if (!soporteArchivoId) throw new RecursoNoEncontrado('El soporte');
      const { tipoMime, tamanoBytes, contenido } = await soportes.abrir(soporteArchivoId, RECURSO_DE_AJUSTES);
      return { nombre: `soporte-de-ajuste.${EXTENSIONES[tipoMime] ?? 'bin'}`, tipoMime, tamanoBytes, contenido };
    });
  }
}
