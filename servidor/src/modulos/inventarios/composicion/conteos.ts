import { AbrirConteo } from '../aplicacion/casos-uso/conteos/abrir-conteo.js';
import { AnularConteo } from '../aplicacion/casos-uso/conteos/anular-conteo.js';
import { CerrarConteo } from '../aplicacion/casos-uso/conteos/cerrar-conteo.js';
import { ContarArticulo } from '../aplicacion/casos-uso/conteos/contar-articulo.js';
import type { DependenciasDeConteos } from '../aplicacion/casos-uso/conteos/dependencias-de-conteos.js';
import {
  ListarConteos,
  ObtenerActaDeConteo,
  ObtenerConteo,
} from '../aplicacion/casos-uso/conteos/obtener-y-listar-conteos.js';
import { ConteosControlador } from '../http/conteos.controlador.js';
import { rutasConteos } from '../http/conteos.rutas.js';
import { PoliticaDeConteosEnConfiguracion } from '../infraestructura/politica-de-conteos-en-configuracion.js';
import { ConsultasDeConteosDrizzle } from '../infraestructura/persistencia/consultas-de-conteos.drizzle.js';
import { RepositorioDeAjustesDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes.drizzle.js';
import { RepositorioDeConteosDrizzle } from '../infraestructura/persistencia/repositorio-de-conteos.drizzle.js';
import { calculadorDeMerma } from './mermas.js';
import { dependenciasDelKardex } from './movimientos.js';

function dependenciasDeConteos(): DependenciasDeConteos {
  return {
    ...dependenciasDelKardex(),
    conteos: new RepositorioDeConteosDrizzle(),
    consultasDeConteos: new ConsultasDeConteosDrizzle(),
    ajustes: new RepositorioDeAjustesDrizzle(),
    politicaDeConteos: new PoliticaDeConteosEnConfiguracion(),
    mermas: calculadorDeMerma(),
  };
}

/** Raíz de composición del inventario físico: abrir, contar, cerrar con su ajuste y anular. */
export function rutasDeConteos() {
  const dependencias = dependenciasDeConteos();
  return rutasConteos(
    new ConteosControlador({
      abrir: new AbrirConteo(dependencias),
      contar: new ContarArticulo(dependencias),
      cerrar: new CerrarConteo(dependencias),
      anular: new AnularConteo(dependencias),
      listar: new ListarConteos(dependencias),
      obtener: new ObtenerConteo(dependencias),
      acta: new ObtenerActaDeConteo(dependencias),
    }),
  );
}
