import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { RetencionDelClienteParaDestino } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import type { RetencionPorAplicar } from '../../../dominio/cobros/lineas-del-cobro.js';
import {
  CargoSinDocumentoDeLibro,
  RetencionDeOtroCargo,
  RetencionNoDisponible,
} from '../../../dominio/cobros/errores-de-cobros.js';
import { CargoNoDisponible } from '../../../dominio/errores-de-aplicaciones.js';
import type { RetencionesDelLibro } from '../../puertos/puertos-de-cobros.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { PeticionDeCobro } from './peticion-de-cobro.js';

/** Las retenciones del cobro y los avisos fiscales que Libro de ventas dio al registrar las nuevas. */
export interface RetencionesResueltas {
  retenciones: RetencionPorAplicar[];
  avisos: string[];
}

interface Dependencias {
  documentos: RepositorioDeDocumentos;
  retenciones: RetencionesDelLibro;
}

/**
 * De dónde salen las retenciones que un cobro descuenta: las que Libro de ventas ya tiene registradas y sin descontar
 * (se piden por su id) y las que se informan al cobrar (se registran allá). Cada una baja el saldo de su cargo, sin
 * dinero y una sola vez; el monto es el de la retención.
 */
export class RetencionesDelCobro {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RetencionNoDisponible, RetencionDeOtroCargo, CargoNoDisponible, CargoSinDocumentoDeLibro */
  async resolver(operador: Operador, pedido: PeticionDeCobro): Promise<RetencionesResueltas> {
    const existentes = await this.existentes(operador, pedido);
    const nuevas = await this.nuevas(operador, pedido);
    return { retenciones: [...existentes, ...nuevas.retenciones], avisos: nuevas.avisos };
  }

  private async existentes(operador: Operador, pedido: PeticionDeCobro): Promise<RetencionPorAplicar[]> {
    if (pedido.retenciones.length === 0) return [];
    const { documentos, retenciones } = this.dependencias;
    const disponibles = new Map<string, RetencionDelClienteParaDestino>(
      (await retenciones.delCliente(operador, pedido.clienteId)).map((retencion) => [retencion.retencionId, retencion]),
    );
    const resueltas: RetencionPorAplicar[] = [];
    for (const [indice, { retencionId }] of pedido.retenciones.entries()) {
      const retencion = disponibles.get(retencionId);
      if (!retencion || resueltas.some((previa) => previa.retencionId === retencionId)) {
        throw new RetencionNoDisponible(indice);
      }
      const cargo = retencion.documentoId
        ? await documentos.buscarPorDocumentoDeLibro(retencion.documentoId, false)
        : null;
      if (!cargo || cargo.clienteId !== pedido.clienteId) throw new RetencionDeOtroCargo(indice);
      resueltas.push({ retencionId, cargoId: cargo.id, montoCentavos: retencion.montoCentavos });
    }
    return resueltas;
  }

  private async nuevas(operador: Operador, pedido: PeticionDeCobro): Promise<RetencionesResueltas> {
    const { documentos, retenciones } = this.dependencias;
    const resueltas: RetencionPorAplicar[] = [];
    const avisos: string[] = [];
    for (const [indice, nueva] of pedido.retencionesNuevas.entries()) {
      const cargo = await documentos.buscarPorId(nueva.cargoId, false);
      if (!cargo || cargo.clienteId !== pedido.clienteId) throw new CargoNoDisponible(null, indice);
      if (!cargo.documentoId) throw new CargoSinDocumentoDeLibro(indice);
      const montoCentavos = aCentavos(nueva.monto);
      const informada = await retenciones.informar(operador, {
        documentoId: cargo.documentoId,
        clienteId: pedido.clienteId,
        regla: nueva.regla,
        baseCentavos: aCentavos(nueva.base),
        montoCentavos,
        motivo: nueva.motivo,
      });
      resueltas.push({ retencionId: informada.retencionId, cargoId: cargo.id, montoCentavos });
      avisos.push(...informada.avisos);
    }
    return { retenciones: resueltas, avisos };
  }
}
