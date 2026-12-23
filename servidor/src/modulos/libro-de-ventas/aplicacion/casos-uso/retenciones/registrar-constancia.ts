import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { crearConstancia } from '../../../dominio/retenciones/constancia-recibida.js';
import { ConstanciaInvalida, ConstanciaRepetida } from '../../../dominio/retenciones/errores-de-retenciones.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import {
  constanciaConRetenciones,
  retencionADto,
  type ConstanciaConRetencionesDto,
  type ResultadoConAvisosDto,
} from '../../dto/retenciones.dto.js';
import type { SolicitudDeConstancia } from '../../dto/solicitud-de-retenciones.js';
import { RECURSO_DE_RETENCIONES, type DependenciasDeRetenciones } from './dependencias-de-retenciones.js';
import { periodosDeLaConstancia, type PeriodosDeLaConstancia } from './periodos-de-la-constancia.js';

/**
 * Registra una constancia y la liga a las retenciones que ampara (§7.5): del mismo cliente e impuesto, vigentes y sin
 * constancia, y su suma debe dar el total. Les fija el período de aplicación de §3.5 (en las de IVA, el que diga la
 * opción de la empresa). Si queda en un mes distinto, la auditoría `corregir` deja el propuesto. El archivo se sube aparte.
 */
export class RegistrarConstancia {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /**
   * @throws RecursoNoEncontrado, ConstanciaInvalida, RetencionesDeLaConstanciaInvalidas, ConstanciaNoCuadra,
   *   ConstanciaRepetida, PeriodoDeAplicacionDeclarado, PeriodoDeAplicacionInvalido, MotivoDelAjusteObligatorio.
   */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeConstancia,
  ): Promise<ResultadoConAvisosDto<ConstanciaConRetencionesDto>> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, solicitud));
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeConstancia) {
    const { constancias, reloj } = this.dependencias;
    const encontradas = await this.retencionesDe(solicitud);
    const total = aCentavos(solicitud.total);
    if (!Number.isSafeInteger(total)) throw new ConstanciaInvalida('El total de la constancia no es válido.');
    const constancia = crearConstancia(
      { ...solicitud, empresaId: operador.empresaId, total },
      { retenciones: encontradas, hoy: await reloj.hoy(operador) },
    );
    const { clienteId, impuesto, numero } = constancia;
    if (await constancias.existeVigente({ clienteId, impuesto, numero })) throw new ConstanciaRepetida();
    const { mesElegido: mes, periodoDeAplicacion: periodo, motivoDelPeriodo: motivo, fecha } = solicitud;
    const escogido = { mes, periodo, motivo };
    const plan = await periodosDeLaConstancia(this.dependencias, operador, {
      retenciones: encontradas,
      fecha,
      escogido,
    });
    await constancias.agregar(constancia);
    const ligadas = await this.ligar(constancia.id, encontradas, plan);
    return { resultado: constanciaConRetenciones(constancia, ligadas), avisos: plan.avisos };
  }

  private async retencionesDe(solicitud: SolicitudDeConstancia): Promise<RetencionRecibida[]> {
    const ids = [...new Set(solicitud.retencionIds)];
    const encontradas = await this.dependencias.retenciones.buscarVarias(ids, true);
    if (encontradas.length !== ids.length) throw new RecursoNoEncontrado('Una de las retenciones');
    return encontradas;
  }

  /** Las liga a la constancia con su período; si el período es a mano, deja la auditoría con el propuesto. */
  private async ligar(constanciaId: string, retenciones: RetencionRecibida[], plan: PeriodosDeLaConstancia) {
    const { retenciones: repositorio, auditoria } = this.dependencias;
    const ligadas: RetencionRecibida[] = [];
    for (const retencion of retenciones) {
      const periodo = plan.periodos.get(retencion.id)!;
      const propuesto = plan.propuestos.get(retencion.id)!;
      if (plan.motivoManual !== null && periodo !== propuesto) {
        await auditoria.registrar({
          recurso: RECURSO_DE_RETENCIONES,
          registroId: retencion.id,
          accion: 'corregir',
          anterior: retencionADto({ ...retencion, periodoDeAplicacion: propuesto }),
          motivo: plan.motivoManual,
        });
      }
      await repositorio.ponerConstancia(retencion.id, { constanciaId, periodo });
      ligadas.push({ ...retencion, constanciaId, periodoDeAplicacion: periodo });
    }
    return ligadas;
  }
}
