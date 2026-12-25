import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SalidaInvalida } from '../../../dominio/salidas/errores-de-salidas.js';
import { exigirSalidaAnulable } from '../../../dominio/salidas/reglas-de-salida.js';
import { anularLaSalida } from '../../apoyo/salidas-de-valores/anular-la-salida.js';
import type { DependenciasDeSalidas } from '../../apoyo/salidas-de-valores/dependencias-de-salidas.js';
import { salidaDto, type SalidaDeValoresDto } from '../../dto/salida-de-valores.dto.js';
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
    await anularLaSalida(this.dependencias, operador, { salida, motivo });
    return salidaDto((await this.dependencias.lecturas.buscar(salida.id))!);
  }
}
