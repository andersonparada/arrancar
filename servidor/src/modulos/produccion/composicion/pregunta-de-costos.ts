import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ConsultarPreguntaDeCostos } from '../aplicacion/casos-uso/costos/consultar-pregunta-de-costos.js';
import { ContestarPreguntaDeCostos } from '../aplicacion/casos-uso/costos/contestar-pregunta-de-costos.js';
import { rutasPreguntaDeCostos } from '../http/pregunta-de-costos.rutas.js';
import { PreguntaDeCostosEnConfiguracion } from '../infraestructura/pregunta-de-costos-en-configuracion.js';

export function rutasDePreguntaDeCostos() {
  const dependencias = {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    pregunta: new PreguntaDeCostosEnConfiguracion(),
  };
  return rutasPreguntaDeCostos({
    consultar: new ConsultarPreguntaDeCostos(dependencias),
    contestar: new ContestarPreguntaDeCostos(dependencias),
  });
}
