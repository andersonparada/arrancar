import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { EmpresaDePracticaNoMarcable } from '../../../dominio/errores.js';
import type { ActividadFiscal } from '../../puertos/actividad-fiscal.js';
import type { DatosDelEmisor, RepositorioDelEmisor } from '../../puertos/repositorio-del-emisor.js';
import { SIN_DATOS_DEL_EMISOR } from './obtener-datos-del-emisor.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDelEmisor;
  actividad: ActividadFiscal;
  auditoria: Auditoria;
}

/** La marca la pone soporte en una empresa ficticia para enseñar el sistema completo con el certificador simulado. */
export class MarcarEmpresaDePractica {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws EmpresaDePracticaNoMarcable si ya tiene conexiones o, al marcarla, algo registrado con efecto real. */
  ejecutar(operador: Operador, { esDePractica }: { esDePractica: boolean }): Promise<DatosDelEmisor> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = (await repositorio.obtener()) ?? SIN_DATOS_DEL_EMISOR;
      if (anterior.esDePractica === esDePractica) return anterior;
      await this.exigirQueSePueda(operador, esDePractica);
      const datos = { ...anterior, esDePractica };
      await repositorio.guardar(datos);
      await auditoria.registrar({
        recurso: 'facturacion-fel.datos-del-emisor',
        registroId: operador.empresaId,
        accion: 'configurar',
        anterior,
      });
      return datos;
    });
  }

  private async exigirQueSePueda(operador: Operador, esDePractica: boolean): Promise<void> {
    const { repositorio, actividad } = this.dependencias;
    if ((await repositorio.contarConexiones()) > 0) {
      throw new EmpresaDePracticaNoMarcable('La empresa ya tiene conexiones: la marca de práctica no se cambia.');
    }
    const hay = esDePractica ? await actividad.describir(operador) : [];
    if (hay.length > 0) {
      throw new EmpresaDePracticaNoMarcable(
        `Solo una empresa sin movimientos puede ser de práctica. Ya tiene ${hay.join(', ')}.`,
      );
    }
  }
}
