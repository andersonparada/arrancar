import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularHorarioCorto } from '../aplicacion/casos-uso/horarios-cortos/anular-horario-corto.js';
import { ConsultarHorariosCortos } from '../aplicacion/casos-uso/horarios-cortos/consultar-horarios-cortos.js';
import { DefinirHorarioCorto } from '../aplicacion/casos-uso/horarios-cortos/definir-horario-corto.js';
import { HorariosCortosControlador } from '../http/horarios-cortos.controlador.js';
import { rutasHorariosCortos } from '../http/horarios-cortos.rutas.js';
import { RepositorioDeCuadrillasDrizzle } from '../infraestructura/persistencia/repositorio-de-cuadrillas.drizzle.js';
import { RepositorioDeHorariosCortosDrizzle } from '../infraestructura/persistencia/repositorio-de-horarios-cortos.drizzle.js';

/** Raíz de composición de los horarios cortos. */
export function rutasDeHorariosCortos() {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo,
    auditoria,
    reloj,
    horarios: new RepositorioDeHorariosCortosDrizzle(),
    cuadrillas: new RepositorioDeCuadrillasDrizzle(),
  };
  return rutasHorariosCortos(
    new HorariosCortosControlador({
      consultar: new ConsultarHorariosCortos(dependencias),
      definir: new DefinirHorarioCorto(dependencias),
      anular: new AnularHorarioCorto(dependencias),
    }),
  );
}
