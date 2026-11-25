import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import {
  AbrirEscrituraDeInmueble,
  SubirEscrituraDeInmueble,
} from '../aplicacion/casos-uso/inmuebles/escritura/escritura-de-inmueble.js';
import {
  AbrirDocumentoDeValor,
  SubirDocumentoDeValor,
} from '../aplicacion/casos-uso/inmuebles/valores/documento-de-valor.js';
import { ArchivosDeInmuebleControlador } from '../http/archivos-de-inmueble.controlador.js';
import { rutasDeArchivosDeInmueble } from '../http/archivos-de-inmueble.rutas.js';
import { ConsultasInmueblesDrizzle } from '../infraestructura/persistencia/consultas-inmuebles.drizzle.js';
import { ConsultasValoresDeInmuebleDrizzle } from '../infraestructura/persistencia/consultas-valores-de-inmueble.drizzle.js';
import { RepositorioInmueblesDrizzle } from '../infraestructura/persistencia/repositorio-inmuebles.drizzle.js';
import { RepositorioValoresDeInmuebleDrizzle } from '../infraestructura/persistencia/repositorio-valores-de-inmueble.drizzle.js';

/** Raíz de composición de la escritura del inmueble y del documento de sus valores. */
export function rutasDeArchivosDeInmuebles() {
  const compartidas = dependenciasCompartidas();
  const base = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    documentos: compartidas.documentos,
    auditoria: compartidas.auditoria,
  };
  const inmuebles = new RepositorioInmueblesDrizzle();
  const escritura = { ...base, repositorio: inmuebles, consultas: new ConsultasInmueblesDrizzle() };
  const valor = {
    ...base,
    inmuebles,
    repositorio: new RepositorioValoresDeInmuebleDrizzle(),
    consultas: new ConsultasValoresDeInmuebleDrizzle(),
  };
  return rutasDeArchivosDeInmueble(
    new ArchivosDeInmuebleControlador({
      subirEscritura: new SubirEscrituraDeInmueble(escritura),
      abrirEscritura: new AbrirEscrituraDeInmueble(escritura),
      subirDocumentoDeValor: new SubirDocumentoDeValor(valor),
      abrirDocumentoDeValor: new AbrirDocumentoDeValor(valor),
    }),
  );
}
