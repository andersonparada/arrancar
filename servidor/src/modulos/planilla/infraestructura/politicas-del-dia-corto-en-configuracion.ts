import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticasDelDiaCorto } from '../aplicacion/puertos/politicas-del-dia-corto.js';

const leer = <T>({ cuentaId, empresaId }: ContextoEmpresa, clave: string): Promise<T> =>
  configuracion.lector.obtener<T>(`planilla.${clave}`, { cuentaId, empresaId });

export class PoliticasDelDiaCortoEnConfiguracion implements PoliticasDelDiaCorto {
  async porHoraSoloMinimo(operador: ContextoEmpresa) {
    const comoSePaga = await leer<string>(operador, 'dias.dia_corto_por_hora');
    if (comoSePaga !== 'minimo_garantizado') return false;
    return (await leer<string>(operador, 'minimo.complemento')) !== 'apagado';
  }

  quienDice(operador: ContextoEmpresa) {
    return leer<'caporal' | 'oficina'>(operador, 'dias.quien_dice_el_dia_corto');
  }

  async extraDesdeElLimite(operador: ContextoEmpresa) {
    return (await leer<string>(operador, 'dias.extra_del_dia_corto')) === 'desde_el_limite_semanal';
  }

  async limiteSemanal(operador: ContextoEmpresa) {
    return Number(await leer<string>(operador, 'jornada.limite_semanal'));
  }

  sabadosParaAvisar(operador: ContextoEmpresa) {
    return leer<number>(operador, 'dias.sabados_cortos_para_avisar');
  }
}
