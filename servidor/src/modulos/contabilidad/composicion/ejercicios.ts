import { CorrelativosPostgres } from '../../core/compartido/infraestructura/correlativos-postgres.js';
import { CerrarEjercicio } from '../aplicacion/casos-uso/ejercicios/cerrar-ejercicio.js';
import type { DependenciasDeEjercicios } from '../aplicacion/casos-uso/ejercicios/dependencias-de-ejercicios.js';
import { ConsultarCierreDeEjercicio } from '../aplicacion/casos-uso/ejercicios/consultar-cierre-de-ejercicio.js';
import { ReabrirEjercicio } from '../aplicacion/casos-uso/ejercicios/reabrir-ejercicio.js';
import { RevisarCierreDeEjercicio } from '../aplicacion/casos-uso/ejercicios/revisar-cierre-de-ejercicio.js';
import { EjerciciosControlador } from '../http/ejercicios.controlador.js';
import { rutasEjercicios } from '../http/ejercicios.rutas.js';
import { BasesFiscalesEnMediador } from '../infraestructura/bases-fiscales-en-mediador.js';
import { CalendarioContableDrizzle } from '../infraestructura/persistencia/calendario-contable.drizzle.js';
import { ConstanciasDeCierreDrizzle } from '../infraestructura/persistencia/constancias-de-cierre.drizzle.js';
import { ConsultasDeEstadosDrizzle } from '../infraestructura/persistencia/consultas-de-estados.drizzle.js';
import { ConsultasDelEjercicioDrizzle } from '../infraestructura/persistencia/consultas-del-ejercicio.drizzle.js';
import { ConsultasPartidasDrizzle } from '../infraestructura/persistencia/consultas-partidas.drizzle.js';
import { RepositorioPartidasDrizzle } from '../infraestructura/persistencia/repositorio-partidas.drizzle.js';
import { RepositorioPeriodosDrizzle } from '../infraestructura/persistencia/repositorio-periodos.drizzle.js';
import { dependenciasDeCierre } from './periodos.js';

function dependenciasDeEjercicios(): DependenciasDeEjercicios {
  return {
    ...dependenciasDeCierre().cierre,
    estados: new ConsultasDeEstadosDrizzle(),
    delEjercicio: new ConsultasDelEjercicioDrizzle(),
    constancias: new ConstanciasDeCierreDrizzle(),
    calendario: new CalendarioContableDrizzle(),
    bases: new BasesFiscalesEnMediador(),
    partidas: new RepositorioPartidasDrizzle(),
    consultasDePartidas: new ConsultasPartidasDrizzle(),
    periodosDePartidas: new RepositorioPeriodosDrizzle(),
    // El número de la partida es del ejercicio: se reinicia cada año sin importar la configuración de la empresa.
    correlativos: new CorrelativosPostgres({ aplica: async () => true }),
  };
}

/** Raíz de composición del cierre del año: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeEjercicios() {
  const dependencias = dependenciasDeEjercicios();
  return rutasEjercicios(
    new EjerciciosControlador({
      consultar: new ConsultarCierreDeEjercicio(dependencias),
      revisar: new RevisarCierreDeEjercicio(dependencias),
      cerrar: new CerrarEjercicio(dependencias),
      reabrir: new ReabrirEjercicio(dependencias),
    }),
  );
}
