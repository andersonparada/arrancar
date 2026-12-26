import '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type * as contrato from '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { LaboresEnCultivos } from '../aplicacion/puertos/labores-en-cultivos.js';

/** Va por el mediador, en la misma transacción: este módulo no importa nada de Cultivos. */
export class LaboresEnCultivosPorMediador implements LaboresEnCultivos {
  private readonly modulos = new ModulosActivosDeLaCuentaEnRegistro();

  async activo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulos.activosPara(cuentaId)).has('cultivos');
  }

  lugares(operador: Operador, de: { localidadId: string; fecha: string }): Promise<contrato.LugaresParaLabores> {
    return mediador.enviar(operador, 'cultivos.lugares_para_labores', de);
  }

  registrar(operador: Operador, orden: contrato.OrdenDeLaboresDelDia): Promise<contrato.LaboresDelDiaRegistradas> {
    return mediador.enviar(operador, 'cultivos.registrar_labores_del_dia', orden);
  }

  async jornalesAnotados(operador: Operador, de: { localidadId: string; fecha: string }): Promise<string[]> {
    return (await mediador.enviar(operador, 'cultivos.jornales_anotados', de)).labores;
  }

  enlaces(operador: Operador): Promise<contrato.EnlacesConLasLaboresDePlanilla> {
    return mediador.enviar(operador, 'cultivos.enlaces_con_planilla', {});
  }

  tiposSinEnlace(operador: Operador): Promise<contrato.TipoDeLaborSinEnlace[]> {
    return mediador.enviar(operador, 'cultivos.tipos_de_labor_para_planilla', {});
  }

  enlazar(operador: Operador, enlaces: contrato.EnlaceDeTipoDeLabor[]): Promise<{ enlazados: number }> {
    return mediador.enviar(operador, 'cultivos.enlazar_tipos_de_labor', { enlaces });
  }
}
