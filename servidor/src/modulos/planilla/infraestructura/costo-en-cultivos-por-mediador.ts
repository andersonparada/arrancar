import '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { OrdenDeCostoDePlanilla } from '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { CostoEnCultivos } from '../aplicacion/puertos/costo-en-cultivos.js';

/** Va por el mediador: este módulo no importa nada de Cultivos. */
export class CostoEnCultivosPorMediador implements CostoEnCultivos {
  private readonly modulos = new ModulosActivosDeLaCuentaEnRegistro();

  async activo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulos.activosPara(cuentaId)).has('cultivos');
  }

  async asignar(operador: Operador, orden: OrdenDeCostoDePlanilla): Promise<string[]> {
    const respuesta = await mediador.enviar(operador, 'cultivos.asignar_costo_de_planilla', orden);
    return respuesta.siembrasCerradas;
  }

  async siembrasCerradas(operador: Operador, planillaId: string): Promise<string[]> {
    const respuesta = await mediador.enviar(operador, 'cultivos.siembras_cerradas_de_la_planilla', { planillaId });
    return respuesta.siembrasCerradas;
  }

  async anular(operador: Operador, datos: { planillaId: string; fecha: string }): Promise<void> {
    await mediador.enviar(operador, 'cultivos.anular_costo_de_planilla', datos);
  }
}
