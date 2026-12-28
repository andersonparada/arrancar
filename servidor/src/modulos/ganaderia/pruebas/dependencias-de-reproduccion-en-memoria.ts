import type { DependenciasDeCamada } from '../aplicacion/casos-uso/reproduccion/dependencias-de-reproduccion.js';
import { dependenciasDeAnimalesEnMemoria, HistorialesEnMemoria, type AnimalesEnMemoria } from './dobles-de-animales.js';
import { JornadasEnMemoria, LactanciasEnMemoria } from './dobles-de-lactancias-y-jornadas.js';
import type { RetirosDeLotes } from '../aplicacion/puertos/retiros-de-lotes.js';
import { DestetesEnMemoria } from './dobles-de-destetes.js';
import { MovimientosEnMemoria } from './dobles-de-movimientos.js';
import { DiagnosticosEnMemoria, PartosEnMemoria, ServiciosEnMemoria } from './dobles-de-reproduccion.js';

/** Los historiales de la prueba comparten una sola lista entre animales: aquí «tener historia» se decide a mano. */
export class HistorialesDeLaPrueba extends HistorialesEnMemoria {
  conHistoria = false;

  override async tieneHistoriaPosteriorAlAlta(): Promise<boolean> {
    return this.conHistoria;
  }
}

const SIN_RETIROS: RetirosDeLotes = {
  deCarne: async () => null,
  deHuevos: async () => null,
  tratamientosPosteriores: async () => [],
};

const eventosEnMemoria = (partos: PartosEnMemoria, animales: AnimalesEnMemoria) => ({
  servicios: new ServiciosEnMemoria(null, animales),
  diagnosticos: new DiagnosticosEnMemoria(),
  lactancias: new LactanciasEnMemoria(partos.lactanciasGuardadas),
  jornadas: new JornadasEnMemoria(),
  destetes: new DestetesEnMemoria(),
  movimientos: new MovimientosEnMemoria(),
});

/**
 * Todo lo que usan los casos de uso de la reproducción, en memoria, sobre los mismos animales, historiales y pesajes
 * que los casos de uso de animales (para dar de alta a la hembra con `DarDeAltaAnimal` y luego hacerla parir).
 */
export function dependenciasDeReproduccionEnMemoria() {
  const historiales = new HistorialesDeLaPrueba();
  const partos = new PartosEnMemoria();
  const base = dependenciasDeAnimalesEnMemoria({ historiales, partos });
  partos.criasPorParto = base.repositorio.criasPorParto;
  const nuevos = eventosEnMemoria(partos, base.repositorio);
  const hato = base.dependencias;
  const { unidadDeTrabajo, configuracion, auditoria, reloj } = hato;
  const dependencias: DependenciasDeCamada = {
    lotes: hato.lotes,
    retiros: SIN_RETIROS,
    ...{ unidadDeTrabajo, configuracion, auditoria, reloj, hato },
    ...nuevos,
    partos,
    consultasDeServicios: nuevos.servicios,
    consultasDeDiagnosticos: nuevos.diagnosticos,
    consultasDePartos: partos,
    animales: hato.repositorio,
  };
  return { ...base, ...nuevos, dependencias, partos, historiales };
}
