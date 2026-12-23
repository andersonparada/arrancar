import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AVISO_DE_DEVOLUCION_FUERA_DE_LA_PUENTE, quedoFueraDeLaPuente } from '../../../dominio/descarte.js';
import { DescarteNoVigente } from '../../../dominio/errores-de-costo.js';
import type { DescarteDto } from '../../dto/bandeja.dto.js';
import type { LineaConReferencia } from '../../puertos/lineas-del-libro.js';
import type { DescarteDeLinea } from '../../puertos/repositorio-descartes.js';
import { lineaParaAuditoria } from './descartar-linea.js';
import type { DependenciasDeBandeja } from './dependencias-de-bandeja.js';

export class DevolverLineaALaBandeja {
  constructor(private readonly dependencias: DependenciasDeBandeja) {}

  /**
   * Devuelve a la bandeja una línea descartada; el descarte queda como historia (con quien lo devolvió) y la acción en
   * la auditoría (`devolver`) con la línea y el motivo del descarte. Avisa si la línea quedó fuera de la puente de
   * compras de activos que armó la apertura.
   * @throws DescarteNoVigente si la línea no está descartada.
   */
  ejecutar(operador: Operador, lineaId: string): Promise<DescarteDto> {
    const { unidadDeTrabajo, costos, lineas, descartes, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await costos.bloquearLineas([lineaId]);
      const descarte = await descartes.vigente(lineaId);
      const [linea] = await lineas.buscar([lineaId]);
      if (!descarte || !linea) throw new DescarteNoVigente('La línea no está descartada.');
      await descartes.devolver(descarte.id, operador.usuarioId, new Date());
      await auditoria.registrar({
        recurso: 'activos-fijos.bandeja',
        registroId: lineaId,
        accion: 'devolver',
        anterior: { ...lineaParaAuditoria(linea), motivoDelDescarte: descarte.motivo },
      });
      return { lineaId, avisos: await this.avisos(operador, { descarte, linea }) };
    });
  }

  private async avisos(
    operador: Operador,
    { descarte, linea }: { descarte: DescarteDeLinea; linea: LineaConReferencia },
  ): Promise<string[]> {
    const { inicioContable, cargaInicial, reloj } = this.dependencias;
    const inicio = await inicioContable.obtener(operador);
    if (!inicio) return [];
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    const fueraDeLaPuente = quedoFueraDeLaPuente({
      descartadaEl: descarte.descartadaEl,
      hoy: await reloj.hoy(operador),
      inicioContable: inicio,
      fechaDeEfecto: fechaDeInicio && fechaDeInicio > linea.fechaEmision ? fechaDeInicio : linea.fechaEmision,
    });
    return fueraDeLaPuente ? [AVISO_DE_DEVOLUCION_FUERA_DE_LA_PUENTE] : [];
  }
}
