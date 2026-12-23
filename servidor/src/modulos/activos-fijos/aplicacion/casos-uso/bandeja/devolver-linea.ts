import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DescarteNoVigente, LineaNoCapitalizable } from '../../../dominio/errores-de-costo.js';
import type { DescarteDto } from '../../dto/bandeja.dto.js';
import type { LineaConReferencia } from '../../puertos/lineas-del-libro.js';
import type { DescarteDeLinea } from '../../puertos/repositorio-descartes.js';
import { lineaParaAuditoria } from './descartar-linea.js';
import type { DependenciasDeBandeja } from './dependencias-de-bandeja.js';
import { avisosDeDevolucion } from '../../../dominio/avisos-de-devolucion.js';
import { eventoDeDevolucion } from './eventos-de-salidas.js';

export class DevolverLineaALaBandeja {
  constructor(private readonly dependencias: DependenciasDeBandeja) {}

  /**
   * Devuelve a la bandeja una línea descartada; el descarte queda como historia (con quien lo devolvió) y la acción en
   * la auditoría (`devolver`) con la línea y lo que decía el descarte. Publica `linea_devuelta` si su salida había
   * llegado a Contabilidad. Avisa si la nota de crédito no vuelve a verse en la bandeja o todavía no se puede aplicar.
   * @throws DescarteNoVigente si la línea no está descartada.
   * @throws LineaNoCapitalizable si su documento está anulado: no hay nada que devolver.
   */
  ejecutar(operador: Operador, lineaId: string): Promise<DescarteDto> {
    const { unidadDeTrabajo, costos, lineas, descartes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await costos.bloquearLineas([lineaId]);
      const descarte = await descartes.vigente(lineaId);
      const [linea] = await lineas.buscar([lineaId]);
      if (!descarte || !linea) throw new DescarteNoVigente('La línea no está descartada.');
      if (!linea.documentoVigente)
        throw new LineaNoCapitalizable('El documento está anulado: no hay nada que devolver a la bandeja.');
      await descartes.devolver(descarte.id, operador.usuarioId, new Date());
      await this.dejarRastro({ descarte, linea });
      if (descarte.eventoPublicado) await this.publicar(operador, { descarte, linea });
      return { lineaId, avisos: await this.avisos(operador, linea) };
    });
  }

  private async avisos(operador: Operador, linea: LineaConReferencia): Promise<string[]> {
    const { cargaInicial, reloj } = this.dependencias;
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    return avisosDeDevolucion(linea, { fechaDeInicio, hoy: await reloj.hoy(operador) });
  }

  private async dejarRastro({ descarte, linea }: Devolucion): Promise<void> {
    const { auditoria, conceptos } = this.dependencias;
    const concepto = descarte.conceptoDeGastoId ? await conceptos.nombre(descarte.conceptoDeGastoId) : null;
    await auditoria.registrar({
      recurso: 'activos-fijos.bandeja',
      registroId: linea.lineaId,
      accion: 'devolver',
      anterior: {
        ...lineaParaAuditoria(linea),
        motivoDelDescarte: descarte.motivo,
        causa: descarte.causa,
        conceptoDeGasto: concepto,
      },
    });
  }

  private async publicar({ empresaId, ...operador }: Operador, { descarte, linea }: Devolucion): Promise<void> {
    const { publicadorEventos, reloj } = this.dependencias;
    const fecha = await reloj.hoy({ empresaId, ...operador });
    await publicadorEventos.publicar([eventoDeDevolucion({ empresaId, descarteId: descarte.id, fecha, linea })]);
  }
}

interface Devolucion {
  descarte: DescarteDeLinea;
  linea: LineaConReferencia;
}
