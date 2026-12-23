import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { HallazgoDeOtroModuloEnElCierre } from '../../../core/contratos/inventarios.contratos.js';
import type { PendientesDeDescarga } from '../puertos/puertos-de-pendientes.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  pendientes: PendientesDeDescarga;
}

export interface RespuestaDelCierre {
  nombreDelModulo: string;
  hallazgos: HallazgoDeOtroModuloEnElCierre[];
}

/** Responde `inventarios.revisar_cierre_del_mes`: no se cierra un mes con ventas sin costo (§7.4). */
export class ResponderRevisionDelCierre extends CasoDeUsoConFuncion<string, RespuestaDelCierre | null> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, periodo: string): Promise<RespuestaDelCierre | null> {
    const cantidad = await this.dependencias.pendientes.pendientesDelMes(periodo);
    if (cantidad === 0) return null;
    const lineas = cantidad === 1 ? '1 línea de venta sigue' : `${cantidad} líneas de venta siguen`;
    const mensaje = `${lineas} por descargar con fecha de este mes o anterior: descárguelas en «Por descargar» o anule la venta.`;
    return {
      nombreDelModulo: 'Ventas y cobros',
      hallazgos: [{ codigo: 'descargas_pendientes', nivel: 'bloquea', mensaje }],
    };
  }
}
