import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MesDeSalidaCerrado, SalidaInvalida } from '../../../dominio/salidas/errores-de-salidas.js';
import { SalidaDeValoresAnulada } from '../../../dominio/salidas/eventos-de-salidas.js';
import { exigirSalidaAnulable } from '../../../dominio/salidas/reglas-de-salida.js';
import type { SalidaDeValores } from '../../../dominio/salidas/salida-de-valores.js';
import {
  RECURSO_DE_SALIDAS,
  type DependenciasDeSalidas,
} from '../../apoyo/salidas-de-valores/dependencias-de-salidas.js';
import { datosDeSalidaDto, salidaDto, type SalidaDeValoresDto } from '../../dto/salida-de-valores.dto.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export interface PeticionDeAnulacionDeSalida {
  id: string;
  motivo: string;
}

/**
 * Anula una salida con fecha de hoy: el dinero vuelve a estar guardado. No se borra; queda con su motivo y en la
 * auditoría, y publica su anulación. Las de Planilla solo se anulan desde Planilla.
 */
export class AnularSalida extends CasoDeUsoConFuncion<PeticionDeAnulacionDeSalida, SalidaDeValoresDto> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Anular una salida no pide ninguna función'));

  constructor(private readonly dependencias: DependenciasDeSalidas) {
    super(dependencias.guardia);
  }

  /** @throws SalidaInvalida, RecursoNoEncontrado, SalidaYaAnulada, SalidaDePlanilla, MesDeSalidaCerrado */
  protected async correr(operador: Operador, pedido: PeticionDeAnulacionDeSalida): Promise<SalidaDeValoresDto> {
    const motivo = pedido.motivo.trim();
    if (motivo === '') throw new SalidaInvalida('motivo', 'Escriba el motivo de la anulación.');
    const salida = await this.dependencias.salidas.bloquear(pedido.id);
    if (!salida) throw new RecursoNoEncontrado('La salida');
    exigirSalidaAnulable(salida);
    await this.anular(operador, salida, motivo);
    return salidaDto((await this.dependencias.lecturas.buscar(salida.id))!);
  }

  private async anular(operador: Operador, salida: SalidaDeValores, motivo: string): Promise<void> {
    const { salidas, auditoria, reloj, periodos, lecturas, publicadorEventos } = this.dependencias;
    const fecha = await reloj.hoy(operador);
    if (!(await periodos.estadoDe(operador, fecha)).abierta) throw new MesDeSalidaCerrado();
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_SALIDAS, registroId: salida.id, accion: 'anular', motivo },
      anterior: datosDeSalidaDto(salida),
    });
    await salidas.marcarAnulada(salida.id, { fecha, anuladoPor: operador.usuarioId, motivo });
    const conceptoNombre = (await lecturas.buscar(salida.id))!.conceptoNombre;
    const informada = { empresaId: operador.empresaId, salida, conceptoNombre };
    await publicadorEventos.publicar([new SalidaDeValoresAnulada(informada, fecha)]);
  }
}
