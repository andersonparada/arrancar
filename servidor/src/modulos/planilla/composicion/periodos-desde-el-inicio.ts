import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { PeriodosDesdeElInicio } from '../aplicacion/periodos-desde-el-inicio.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';

export const periodosDesdeElInicio = (): PeriodosDesdeElInicio =>
  new PeriodosDesdeElInicio({
    cargaInicial: new CargaInicialEnMediador(),
    modulos: new ModulosActivosDeLaCuentaEnRegistro(),
  });
