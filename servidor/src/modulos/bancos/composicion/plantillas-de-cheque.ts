import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ArmarPruebaDeVersion } from '../aplicacion/casos-uso/plantillas-de-cheque/armar-prueba-de-version.js';
import { CambiarEstadoDePlantilla } from '../aplicacion/casos-uso/plantillas-de-cheque/cambiar-estado-de-plantilla.js';
import {
  ListarPlantillasDeSoporte,
  ListarVersionesDePlantilla,
  ObtenerVersionDePlantilla,
} from '../aplicacion/casos-uso/plantillas-de-cheque/consultar-plantillas-de-soporte.js';
import { CrearPlantillaDeCheque } from '../aplicacion/casos-uso/plantillas-de-cheque/crear-plantilla-de-cheque.js';
import { PublicarVersionDePlantilla } from '../aplicacion/casos-uso/plantillas-de-cheque/publicar-version-de-plantilla.js';
import { VolverALaDeFabrica } from '../aplicacion/casos-uso/plantillas-de-cheque/volver-a-la-de-fabrica.js';
import { PlantillasDeChequeControlador } from '../http/plantillas-de-cheque.controlador.js';
import { rutasPlantillasDeCheque } from '../http/plantillas-de-cheque.rutas.js';
import { RepositorioDePlantillasDeChequeDrizzle } from '../infraestructura/persistencia/repositorio-de-plantillas-de-cheque.drizzle.js';

/** Raíz de composición de las bases de cheque de la instalación (soporte): el único lugar donde se eligen las implementaciones. */
export function rutasDePlantillasDeCheque() {
  const dependencias = {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    repositorio: new RepositorioDePlantillasDeChequeDrizzle(),
  };
  return rutasPlantillasDeCheque(
    new PlantillasDeChequeControlador({
      listar: new ListarPlantillasDeSoporte(dependencias),
      versiones: new ListarVersionesDePlantilla(dependencias),
      version: new ObtenerVersionDePlantilla(dependencias),
      crear: new CrearPlantillaDeCheque(dependencias),
      publicar: new PublicarVersionDePlantilla(dependencias),
      cambiarEstado: new CambiarEstadoDePlantilla(dependencias),
      deFabrica: new VolverALaDeFabrica(dependencias),
      prueba: new ArmarPruebaDeVersion(dependencias),
    }),
  );
}
