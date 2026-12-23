import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esSobrante, exigirPorAprobar } from '../../../dominio/ajuste.js';
import { AjusteInvalido } from '../../../dominio/errores-de-ajuste.js';
import { textoOpcional } from '../../../dominio/plan-de-documento.js';
import { revisarFechaDeSoporte } from '../../../dominio/soporte-de-faltante.js';
import type { AjusteDto } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { SolicitudDeSoportePorAprobar } from '../../dto/soporte-y-factura.dto.js';
import { auditarLineas, lineaDe, respuestaDelAjuste, tomarAjuste } from './apoyo.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

/**
 * Anota, cambia o borra el número y la fecha del soporte de un faltante que espera aprobación, sin rechazar el ajuste
 * (§INV-SF I). Es de quien registra: el mismo permiso que sube el archivo.
 */
export class AnotarSoportePorAprobar {
  constructor(private readonly dependencias: DependenciasDeSoporteYFactura) {}

  /** @throws RecursoNoEncontrado, AjusteNoPorAprobar, AjusteInvalido (un sobrante), FechaDeSoporteNoValida. */
  async ejecutar(operador: Operador, pedido: SolicitudDeSoportePorAprobar, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo, consultasDeAjustes, soporteYFactura, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { ajuste, lineas } = await tomarAjuste(this.dependencias, pedido.ajusteId);
      exigirPorAprobar(ajuste.estado);
      const linea = lineaDe(lineas, pedido.lineaId);
      if (esSobrante(linea)) throw new AjusteInvalido('Un sobrante no lleva soporte de faltante.');
      const numero = textoOpcional(pedido.soporteNumero, 'Número del soporte', 60);
      // Sin número se borra la fecha que hubiera, pero no se acepta una nueva sin él.
      revisarFechaDeSoporte({ numero, fecha: pedido.soporteFecha }, await reloj.hoy(operador));
      const antes = await consultasDeAjustes.obtener(ajuste.id);
      const soporte = {
        soporteNumero: numero,
        soporteFecha: numero ? pedido.soporteFecha : null,
        soporteArchivoId: linea.soporteArchivoId,
      };
      await soporteYFactura.cambiarSoporte({ ajusteId: ajuste.id, lineaId: linea.id }, soporte);
      const auditado = { ajusteId: ajuste.id, antes, lineaIds: [linea.id] };
      await auditarLineas(this.dependencias, { ...auditado, accion: 'corregir', operacion: 'soporte_por_aprobar' });
      return respuestaDelAjuste(this.dependencias, { ajusteId: ajuste.id, vista });
    });
  }
}
