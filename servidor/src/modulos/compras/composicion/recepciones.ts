import { AnularRecepcion } from '../aplicacion/casos-uso/recepciones/anular-recepcion.js';
import {
  ListarRecepcionesDeOrden,
  ObtenerLoPorRecibir,
} from '../aplicacion/casos-uso/recepciones/consultar-recepciones.js';
import { RegistrarRecepcion } from '../aplicacion/casos-uso/recepciones/registrar-recepcion.js';
import { RecepcionesControlador } from '../http/recepciones.controlador.js';
import { rutasRecepciones } from '../http/recepciones.rutas.js';
import { BodegaEnMediador } from '../infraestructura/bodega-en-mediador.js';
import { ConsultasDeRecepcionesDrizzle } from '../infraestructura/persistencia/consultas-de-recepciones.drizzle.js';
import { RepositorioDeRecepcionesDrizzle } from '../infraestructura/persistencia/repositorio-de-recepciones.drizzle.js';
import { dependenciasDeOrdenes, proteccionDeLoFacturado } from './ordenes.js';

/** Raíz de composición de lo recibido contra las órdenes. */
export function rutasDeRecepciones() {
  const dependencias = {
    ...dependenciasDeOrdenes(),
    recepciones: new RepositorioDeRecepcionesDrizzle(),
    consultasDeRecepciones: new ConsultasDeRecepcionesDrizzle(),
    bodega: new BodegaEnMediador(),
    loFacturado: proteccionDeLoFacturado(),
  };
  return rutasRecepciones(
    new RecepcionesControlador({
      porRecibir: new ObtenerLoPorRecibir(dependencias),
      listar: new ListarRecepcionesDeOrden(dependencias),
      registrar: new RegistrarRecepcion(dependencias),
      anular: new AnularRecepcion(dependencias),
    }),
  );
}
