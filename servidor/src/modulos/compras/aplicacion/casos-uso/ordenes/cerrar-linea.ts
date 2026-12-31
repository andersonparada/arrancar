import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenNoEditable } from '../../../dominio/errores.js';
import { cerradaAlCerrar, pendienteDe } from '../../../dominio/lo-recibido.js';
import { exigirMotivo } from '../../../dominio/reglas-de-la-orden.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import {
  exigirRevisionVista,
  ordenBloqueada,
  ordenLeida,
  RECURSO_DE_ORDENES,
  type DependenciasDeCorregir,
  type DependenciasDeEnvio,
} from './dependencias.js';

export interface PedidoDeCierreDeLinea {
  ordenId: string;
  lineaId: string;
  motivo: string;
  revision: number;
}

export class CerrarLinea {
  constructor(private readonly dependencias: DependenciasDeEnvio & DependenciasDeCorregir) {}

  /**
   * Lo pendiente de una sola cosa ya no se espera; la orden sigue abierta por las demás.
   * @throws OrdenNoEditable, OrdenCambiada, RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, pedido: PedidoDeCierreDeLinea): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio, auditoria, ahora } = this.dependencias;
    const { ordenId, revision } = pedido;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const seguirIgual = await this.dependencias.loFacturado.tomar(operador, ordenId);
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      await seguirIgual();
      exigirRevisionVista(orden, revision);
      const { motivo } = exigirMotivo({ usuarioId: operador.usuarioId, en: ahora(), motivo: pedido.motivo });
      const anterior = await ordenLeida(this.dependencias, ordenId);
      orden.anotarMovimiento();
      await repositorio.cerrarLineas({ ordenId, motivo, lineas: [this.cierreDe(anterior, pedido.lineaId)] });
      await repositorio.guardar(orden);
      const registro = { recurso: RECURSO_DE_ORDENES, registroId: ordenId, accion: 'cerrar' as const };
      await auditoria.registrar({ ...registro, anterior, motivo });
      return ordenLeida(this.dependencias, ordenId);
    });
  }

  private cierreDe(orden: OrdenDto, lineaId: string) {
    const linea = orden.lineas.find((l) => l.id === lineaId);
    if (!linea) throw new RecursoNoEncontrado('La línea');
    if (pendienteDe(linea) === 0n) throw new OrdenNoEditable('De esa cosa ya no se espera nada.');
    return { lineaId, cantidadCerrada: cerradaAlCerrar(linea) };
  }
}
