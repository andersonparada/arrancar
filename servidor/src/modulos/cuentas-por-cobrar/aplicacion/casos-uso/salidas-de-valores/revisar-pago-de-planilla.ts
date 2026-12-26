import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PagoPorRevisar, RevisionDelPago } from '../../../../core/contratos/planilla-dinero-guardado.contratos.js';
import { avisosDelPagoCorregido } from '../../../dominio/conteos/papeles-atrasados.js';
import { exigirPermisoDeSacar } from '../../apoyo/salidas-de-valores/exigir-permiso-de-sacar.js';
import type { DependenciasDeSalidasDePlanilla } from '../../apoyo/salidas-de-valores/sacar-la-de-planilla.js';
import type { AjustesVigentes } from '../../puertos/puertos-de-conteos.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export interface DependenciasDeRevisarPago extends DependenciasDeSalidasDePlanilla {
  ajustesDeConteo: AjustesVigentes;
}

const menorFecha = (una: string, otra: string): string => (una < otra ? una : otra);

/**
 * Lo que Planilla necesita saber del dinero guardado antes de corregir el día de un pago: si hay un conteo desde la
 * menor de las dos fechas, si su salida sigue con la misma fecha y si un faltante ya ajustado pudo ser este pago.
 */
export class RevisarPagoDePlanilla extends CasoDeUsoConFuncion<PagoPorRevisar, RevisionDelPago> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeRevisarPago) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado */
  protected async correr(operador: Operador, pago: PagoPorRevisar): Promise<RevisionDelPago> {
    const { permisosDeUsuario, conteos, salidas } = this.dependencias;
    await exigirPermisoDeSacar(permisosDeUsuario, operador);
    const ultimoConteo = await conteos.fechaDelUltimo();
    const desde = menorFecha(pago.fechaContable, pago.fechaDeEntrega);
    const salida = pago.pagoDePlanillaId
      ? await salidas.bloquearVigenteDePlanilla({ pagoDePlanillaId: pago.pagoDePlanillaId })
      : null;
    return {
      hayConteoDesde: ultimoConteo !== null && ultimoConteo >= desde,
      salidaEnLaFecha: salida?.fecha === pago.fechaContable,
      avisos: await this.avisos(pago, desde),
    };
  }

  private async avisos(pago: PagoPorRevisar, desde: string): Promise<RevisionDelPago['avisos']> {
    const { fechaContable, fechaDeEntrega, montoCentavos: totalCentavos } = pago;
    const correccion = {
      antes: { fecha: fechaContable, totalCentavos },
      despues: { fecha: fechaDeEntrega, totalCentavos },
      anotadoEn: new Date(pago.anotadoEn),
    };
    const ajustes = await this.dependencias.ajustesDeConteo.desde(desde);
    return avisosDelPagoCorregido(correccion, ajustes).map((detalle) => ({
      codigo: 'faltante_que_era_el_pago',
      detalle,
    }));
  }
}
