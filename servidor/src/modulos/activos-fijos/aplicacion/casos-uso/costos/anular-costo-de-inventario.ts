import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Activo } from '../../../dominio/activo.js';
import type { Costo } from '../../../dominio/costo.js';
import { CostoDeActivoNegativo, SalidaDeObraNoAnulable } from '../../../dominio/errores-de-costo.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';
import { eventoDeCostoAnulado } from './eventos-de-costos.js';

/** Lo que trae el aviso `inventarios.salida_por_anular`. */
export interface SalidaPorAnular {
  documentoId: string;
  activoId: string;
}

const MOTIVO = 'Se anuló la salida de Inventarios que le dio este costo.';

export class AnularCostoDeInventario {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  /**
   * Responde al aviso `inventarios.salida_por_anular` (INV-AF), dentro de la transacción de la anulación: anula los
   * costos vigentes que esa salida le dio al activo, los deja en la auditoría y publica `costo_anulado`. Si el activo ya
   * no está en construcción (se puso en uso o se dio de baja) lanza su error y la anulación de la salida se deshace. Una salida
   * sin costos vigentes en el activo no hace nada.
   * @throws SalidaDeObraNoAnulable si el activo ya no está en construcción (se puso en uso o se dio de baja).
   * @throws SalidaDeObraNoAnulable también si el costo es anterior a una división vigente (se anula primero la división).
   * @throws CostoDeActivoNegativo si el activo quedaría con costo negativo.
   */
  ejecutar(operador: Operador, aviso: SalidaPorAnular): Promise<void> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { repositorio, costos } = this.dependencias;
      const [activo] = await repositorio.buscarBloqueando([aviso.activoId]);
      if (!activo) return;
      const vigentes = await costos.vigentesDeSalidaDeInventario(aviso.documentoId, aviso.activoId);
      if (vigentes.length === 0) return;
      const { estado, codigo } = activo.instantanea();
      if (estado !== 'en_construccion') throw new SalidaDeObraNoAnulable(codigo);
      const quitado = vigentes.reduce((suma, costo) => suma + costo.instantanea().montoCentavos, 0);
      const total = (await costos.totalesVigentes([aviso.activoId])).get(aviso.activoId) ?? 0;
      await this.rechazarSiHayDivision(vigentes, codigo);
      if (total - quitado < 0) throw new CostoDeActivoNegativo(activo.instantanea().codigo);
      for (const costo of vigentes) await this.anular(operador, { costo, activo });
    });
  }

  private async rechazarSiHayDivision(vigentes: Costo[], codigoDelActivo: string): Promise<void> {
    for (const costo of vigentes) {
      if (await this.dependencias.costos.esAnteriorAUnaDivisionVigente(costo.id.valor)) {
        throw new SalidaDeObraNoAnulable(codigoDelActivo);
      }
    }
  }

  private async anular(operador: Operador, { costo, activo }: { costo: Costo; activo: Activo }): Promise<void> {
    const { costos, consultasDeCostos, auditoria, clases, reloj, publicadorEventos } = this.dependencias;
    const anterior = await consultasDeCostos.obtener(costo.id.valor);
    costo.anularPorSalidaDeInventario({ motivo: MOTIVO, usuarioId: operador.usuarioId, ahora: new Date() });
    await costos.guardar(costo);
    await auditoria.registrar({
      recurso: 'activos-fijos.costos',
      registroId: costo.id.valor,
      accion: 'anular',
      anterior,
      motivo: MOTIVO,
    });
    const clase = await clases.buscar(Identificador.desde(activo.instantanea().claseId));
    const incisoFiscal = clase!.instantanea().incisoFiscal;
    await publicadorEventos.publicar([
      eventoDeCostoAnulado({ activo, incisoFiscal }, costo, { hoy: await reloj.hoy(operador) }),
    ]);
  }
}
