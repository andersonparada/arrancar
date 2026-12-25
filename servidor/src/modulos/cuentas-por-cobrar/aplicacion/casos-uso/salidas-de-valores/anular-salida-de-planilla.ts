import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PagoEnEfectivoAnulado } from '../../../../core/contratos/planilla-dinero-guardado.contratos.js';
import { SalidaDePlanillaSeAnulaHoy } from '../../../dominio/salidas/errores-de-salidas.js';
import type { SalidaDeValores } from '../../../dominio/salidas/salida-de-valores.js';
import { anularLaSalida } from '../../apoyo/salidas-de-valores/anular-la-salida.js';
import { RECURSO_DE_SALIDAS } from '../../apoyo/salidas-de-valores/dependencias-de-salidas.js';
import {
  sacarLaDePlanilla,
  type DependenciasDeSalidasDePlanilla,
} from '../../apoyo/salidas-de-valores/sacar-la-de-planilla.js';
import { datosDeSalidaDto } from '../../dto/salida-de-valores.dto.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

type Corregido = NonNullable<PagoEnEfectivoAnulado['corregido']>;

/** El motivo de una salida admite 300 letras, igual que el de Planilla: si el rótulo no cabe, va solo el motivo. */
const motivoDesdePlanilla = (motivo: string): string => {
  const rotulado = `Anulado desde Planilla: ${motivo}`;
  return [...rotulado].length <= 300 ? rotulado : motivo;
};

/**
 * Planilla anuló un pago o un anticipo (§20 M-5). Si se pagó con dinero guardado: lo que no salió vuelve con fecha de
 * hoy; lo que salió a otra persona por el mismo monto queda vigente, ligado al anticipo correcto; por otro monto, se
 * anula y se saca de nuevo el correcto. Si no se pagó con dinero guardado, no hace nada.
 */
export class AnularSalidaDePlanilla extends CasoDeUsoConFuncion<PagoEnEfectivoAnulado, void> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Anular una salida no pide ninguna función'));

  constructor(private readonly dependencias: DependenciasDeSalidasDePlanilla) {
    super(dependencias.guardia);
  }

  /** @throws SalidaDePlanillaSeAnulaHoy, MesDeSalidaCerrado y lo de sacar el monto correcto. */
  protected async correr(operador: Operador, aviso: PagoEnEfectivoAnulado): Promise<void> {
    const salida = await this.dependencias.salidas.bloquearVigenteDePlanilla(aviso);
    if (!salida) return;
    const hoy = await this.dependencias.reloj.hoy(operador);
    if (aviso.fecha !== hoy) throw new SalidaDePlanillaSeAnulaHoy();
    const { corregido, motivo } = aviso;
    if (corregido?.montoCentavos === salida.efectivoCentavos) return this.ligar(salida, corregido, motivo);
    await anularLaSalida(this.dependencias, operador, { salida, motivo: motivoDesdePlanilla(motivo) });
    if (corregido) await sacarLaDePlanilla(this.dependencias, operador, { ...corregido, fecha: hoy });
  }

  private async ligar(salida: SalidaDeValores, corregido: Corregido, motivo: string): Promise<void> {
    const { salidas, auditoria } = this.dependencias;
    const { anticipoDePlanillaId, entregadoA } = corregido;
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_SALIDAS, registroId: salida.id, accion: 'corregir', motivo },
      anterior: datosDeSalidaDto(salida),
    });
    await salidas.ligarAlAnticipo(salida.id, { anticipoDePlanillaId, entregadoA });
  }
}
