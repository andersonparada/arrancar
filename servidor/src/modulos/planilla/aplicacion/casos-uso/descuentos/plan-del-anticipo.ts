import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { validarDescuento } from '../../../dominio/reglas-de-descuento.js';
import type { PlanDeAnticipoDto, SolicitudDePlanDeAnticipo, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import { datosDeAnticipo, laCuota, montoDelAnticipo } from './datos-de-anticipo.js';
import { exigirPermisosDeEscritura } from './dependencias-de-descuentos.js';

/** Lo que la vista previa del plan necesita: la unidad de trabajo, el reloj y la configuración de los anticipos. */
export interface DependenciasDelPlanDeAnticipo {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  politicas: Pick<PoliticasDeAnticipos, 'periodosMinimos'>;
}

export class PlanDelAnticipo {
  constructor(private readonly dependencias: DependenciasDelPlanDeAnticipo) {}

  /**
   * El plan de descuento que tendría un anticipo (CT art. 99) con las mismas reglas con que se registra, sin guardar nada:
   * cuota y número de planillas, o el porcentaje. Un plazo menor a los períodos mínimos sin la autorización escrita del
   * trabajador se rechaza igual que al registrar.
   * @throws MontosSinPermiso, AnticipoInvalido o DescuentoInvalido.
   */
  ejecutar(
    operador: Operador,
    datos: { solicitud: SolicitudDePlanDeAnticipo; vista: VistaDeDescuentos },
  ): Promise<PlanDeAnticipoDto> {
    exigirPermisosDeEscritura(datos.vista, false);
    const { unidadDeTrabajo, reloj, politicas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { solicitud } = datos;
      const monto = montoDelAnticipo(solicitud.monto);
      const periodosMinimos = await politicas.periodosMinimos(operador);
      const cuota = laCuota(solicitud, monto, periodosMinimos);
      const autorizacionEscrita = solicitud.autorizacionEscrita === true;
      validarDescuento({
        ...datosDeAnticipo('', '', { autorizacionEscrita, periodosMinimos }),
        ...cuota,
        montoTotalCentavos: monto,
        fechaDeInicio: await reloj.hoy(operador),
      });
      return planDe({ monto, cuota, periodosMinimos });
    });
  }
}

/** El plan para la pantalla: la cuota de cada planilla y en cuántas se descuenta, o el porcentaje. */
function planDe(datos: {
  monto: number;
  cuota: ReturnType<typeof laCuota>;
  periodosMinimos: number;
}): PlanDeAnticipoDto {
  const { monto, cuota, periodosMinimos } = datos;
  const { cuotaCentavos } = cuota;
  return {
    monto: deCentavos(monto),
    forma: cuota.forma,
    cuota: cuotaCentavos === null ? null : deCentavos(cuotaCentavos),
    porcentaje: cuota.porcentaje,
    planillas: cuotaCentavos === null ? null : Math.ceil(monto / cuotaCentavos),
    periodosMinimos,
  };
}
