import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import {
  DIAS_DEL_AVISO,
  resumirAnulacionesPasadas,
  SIN_ANULACIONES_PASADAS,
  type ResumenDeAnulacionesPasadas,
} from '../../../dominio/reportes-de-ventas/anulaciones-de-dias-anteriores.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { ConsultasDeFacturasParaReportes } from '../../puertos/puertos-de-reportes-de-facturas.js';

export interface DependenciasDeAnulacionesPasadas {
  guardia: GuardiaDeFunciones;
  reloj: Reloj;
  modulos: { activosPara(cuentaId: string): Promise<ReadonlySet<string>> };
  avisos: { conAccesoTotal(cuentaId: string): Promise<string[]> };
  facturas: Pick<ConsultasDeFacturasParaReportes, 'anulaciones'>;
}

/** El aviso al dueño dentro de la aplicación: quien no tiene acceso total recibe cero. */
export class ConsultarAnulacionesPasadas extends CasoDeUsoConFuncion<void, ResumenDeAnulacionesPasadas> {
  readonly requisito = exento('Solo lee; el aviso no se apaga con las funciones');

  constructor(private readonly dependencias: DependenciasDeAnulacionesPasadas) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<ResumenDeAnulacionesPasadas> {
    const { modulos, avisos, facturas, reloj } = this.dependencias;
    if (!(await modulos.activosPara(operador.cuentaId)).has('facturacion-fel')) {
      throw new RecursoNoEncontrado('El aviso');
    }
    if (!(await avisos.conAccesoTotal(operador.cuentaId)).includes(operador.usuarioId)) return SIN_ANULACIONES_PASADAS;
    const hoy = await reloj.hoy(operador);
    const pedidas = await facturas.anulaciones({ desde: sumarDias(hoy, -(DIAS_DEL_AVISO - 1)), hasta: hoy });
    return resumirAnulacionesPasadas(pedidas, operador.usuarioId);
  }
}
