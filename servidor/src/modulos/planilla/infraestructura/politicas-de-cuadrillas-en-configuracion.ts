import { configuracion } from '../../core/configuracion/contexto.js';
import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import type { PoliticasDeCuadrillas } from '../aplicacion/puertos/puertos-de-cuadrillas.js';

const leer = <T>({ cuentaId, empresaId }: ContextoEmpresa, clave: string): Promise<T> => {
  return configuracion.lector.obtener<T>(`planilla.cuadrillas.${clave}`, { cuentaId, empresaId });
};

export class PoliticasDeCuadrillasEnConfiguracion implements PoliticasDeCuadrillas {
  encargadoObligatorio(operador: ContextoEmpresa) {
    return leer<boolean>(operador, 'encargado_obligatorio');
  }

  jornadasEnOtraLocalidad(operador: ContextoEmpresa) {
    return leer<boolean>(operador, 'jornadas_en_otra_localidad');
  }

  personasDeOtroGrupo(operador: ContextoEmpresa) {
    return leer<'avisar' | 'rechazar'>(operador, 'personas_de_otro_grupo');
  }

  repartoDeUnidades(operador: ContextoEmpresa) {
    return leer<'partes_iguales' | 'segun_jornales'>(operador, 'reparto_de_unidades');
  }

  mixtoConTareas(operador: ContextoEmpresa) {
    return leer<'tarea' | 'dia_y_tarea'>(operador, 'mixto_con_tareas');
  }

  altasConJornadasAnteriores(operador: ContextoEmpresa) {
    return leer<'avisar' | 'bloquear'>(operador, 'altas_con_jornadas_anteriores');
  }

  diasParaAvisarJornadaAntigua(operador: ContextoEmpresa) {
    return leer<number | null>(operador, 'dias_para_avisar_jornada_antigua');
  }
}
