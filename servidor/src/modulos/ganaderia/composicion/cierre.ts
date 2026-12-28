import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { CerrarGanaderia } from '../aplicacion/casos-uso/cierre/cerrar-ganaderia.js';
import { ConsultarCierre } from '../aplicacion/casos-uso/cierre/consultar-cierre.js';
import { ReabrirGanaderia } from '../aplicacion/casos-uso/cierre/reabrir-ganaderia.js';
import { RevisorDelCierre } from '../aplicacion/casos-uso/cierre/revisor-del-cierre.js';
import { CierreControlador } from '../http/cierre.controlador.js';
import { rutasCierre } from '../http/cierre.rutas.js';
import { InicioDeLaEmpresaEnMediador } from '../infraestructura/inicio-de-la-empresa-en-mediador.js';
import { CierresDeGanaderiaDrizzle } from '../infraestructura/persistencia/cierres-de-ganaderia.drizzle.js';

/** El revisor que usan los casos de uso que cambian existencias (animales, traslados, partos y leche). */
export function crearRevisorDelCierre(): RevisorDelCierre {
  return new RevisorDelCierre(new CierresDeGanaderiaDrizzle());
}

/** Raíz de composición del cierre: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeCierre() {
  const compartidas = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    cierres: new CierresDeGanaderiaDrizzle(),
  };
  const casos = {
    consultar: new ConsultarCierre({ ...dependencias, inicio: new InicioDeLaEmpresaEnMediador() }),
    cerrar: new CerrarGanaderia(dependencias),
    reabrir: new ReabrirGanaderia(dependencias),
  };
  return rutasCierre(new CierreControlador(casos));
}
