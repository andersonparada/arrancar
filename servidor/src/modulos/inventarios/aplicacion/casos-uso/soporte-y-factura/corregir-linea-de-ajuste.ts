import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esSobrante, exigirPorAprobar, revisarCorreccionDeLinea } from '../../../dominio/ajuste.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { AjusteInvalido } from '../../../dominio/errores-de-ajuste.js';
import { revisarFechaDeSoporte } from '../../../dominio/soporte-de-faltante.js';
import type { AjusteDto, SolicitudDeCorreccionDeLinea } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { CambioDeSoporte, LineaConFactura } from '../../puertos/soporte-y-factura.js';
import { RECURSO_DE_AJUSTES } from '../ajustes/dependencias-de-ajustes.js';
import { auditarLineas, lineaDe, respuestaDelAjuste, tomarAjuste, type AjusteTomado } from './apoyo.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

function exigirSinSoporteEnSobrante(solicitud: SolicitudDeCorreccionDeLinea, linea: LineaConFactura): void {
  if (esSobrante(linea) && (solicitud.soporteFecha || solicitud.soporteArchivoId)) {
    throw new AjusteInvalido('Un sobrante no lleva fecha ni archivo de soporte.');
  }
}

/** La que se mandó o, si no se mandó, la que la línea tenía. */
function fechaQueQueda(
  solicitud: SolicitudDeCorreccionDeLinea,
  linea: LineaConFactura,
  numero: string | null,
): string | null {
  if (!numero) return null;
  return solicitud.soporteFecha === undefined ? linea.soporteFecha : solicitud.soporteFecha;
}

export class CorregirLineaDeAjuste {
  constructor(private readonly dependencias: DependenciasDeSoporteYFactura) {}

  /**
   * Cambia la causa, el soporte (número, fecha y archivo) y, en un sobrante, el costo de una línea de un ajuste **de
   * conteo** que espera aprobación (§6.10 e INV-SF I): el conteo deja los faltantes como `sin_causa_exceptuada` y quien
   * aprueba los reclasifica. La fecha y el archivo se conservan si no se mandan. No mueve el inventario.
   * @throws RecursoNoEncontrado si el ajuste o la línea no existen, o no se ve su bodega.
   * @throws AjusteNoPorAprobar, AjusteInvalido, SoporteNoValido, FechaDeSoporteNoValida.
   */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeCorreccionDeLinea,
    vista: VistaDelKardex,
  ): Promise<AjusteDto> {
    const { unidadDeTrabajo, ajustes, consultasDeAjustes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const tomado = await tomarAjuste(this.dependencias, solicitud.ajusteId);
      const linea = this.exigirDeConteo(tomado, solicitud.lineaId);
      const costo = solicitud.costoTotal?.trim();
      const cambio = revisarCorreccionDeLinea(linea, {
        causa: solicitud.causa,
        soporteNumero: solicitud.soporteNumero,
        costoTotal: costo ? aCentavosEnteros(costo) : null,
      });
      const soporte = await this.soporteDe(operador, { solicitud, linea, numero: cambio.soporteNumero });
      const antes = await consultasDeAjustes.obtener(tomado.ajuste.id);
      await ajustes.corregirLinea(linea.id, cambio);
      await this.guardarSoporte(tomado.ajuste.id, linea, soporte);
      const auditado = { ajusteId: tomado.ajuste.id, antes, lineaIds: [linea.id] };
      await auditarLineas(this.dependencias, { ...auditado, accion: 'corregir', operacion: 'linea_de_conteo' });
      return respuestaDelAjuste(this.dependencias, { ajusteId: tomado.ajuste.id, vista });
    });
  }

  private exigirDeConteo({ ajuste, lineas }: AjusteTomado, lineaId: string): LineaConFactura {
    exigirPorAprobar(ajuste.estado);
    if (ajuste.origen !== 'conteo') {
      throw new AjusteInvalido('Solo se corrigen las líneas de un ajuste que nació de un inventario físico.');
    }
    return lineaDe(lineas, lineaId);
  }

  /** Lo que queda del soporte: sin número no hay fecha, y un sobrante no lleva fecha ni archivo. */
  private async soporteDe(
    operador: Operador,
    datos: { solicitud: SolicitudDeCorreccionDeLinea; linea: LineaConFactura; numero: string | null },
  ): Promise<CambioDeSoporte> {
    const { solicitud, linea, numero } = datos;
    exigirSinSoporteEnSobrante(solicitud, linea);
    const soporteFecha = fechaQueQueda(solicitud, linea, numero);
    const hoy = await this.dependencias.reloj.hoy(operador);
    revisarFechaDeSoporte({ numero, fecha: solicitud.soporteFecha ?? soporteFecha }, hoy);
    return {
      soporteNumero: numero,
      soporteFecha,
      soporteArchivoId: await this.archivoQueQueda(operador, solicitud, linea),
    };
  }

  private async archivoQueQueda(
    operador: Operador,
    { soporteArchivoId }: SolicitudDeCorreccionDeLinea,
    linea: LineaConFactura,
  ): Promise<string | null> {
    if (!soporteArchivoId || soporteArchivoId === linea.soporteArchivoId) return linea.soporteArchivoId;
    await this.dependencias.archivos.reclamar(soporteArchivoId, operador.usuarioId);
    return soporteArchivoId;
  }

  /** El archivo que se reemplaza mientras espera se borra: todavía no respaldaba nada aprobado. */
  private async guardarSoporte(ajusteId: string, linea: LineaConFactura, soporte: CambioDeSoporte): Promise<void> {
    const { soporteYFactura, soportes } = this.dependencias;
    await soporteYFactura.cambiarSoporte({ ajusteId, lineaId: linea.id }, soporte);
    if (linea.soporteArchivoId && linea.soporteArchivoId !== soporte.soporteArchivoId) {
      await soportes.eliminar(linea.soporteArchivoId, RECURSO_DE_AJUSTES);
    }
  }
}
