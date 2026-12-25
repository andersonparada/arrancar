import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularReparto } from '../aplicacion/casos-uso/repartos/anular-reparto.js';
import { ListarRepartos, ObtenerReparto } from '../aplicacion/casos-uso/repartos/consultar-repartos.js';
import type { DependenciasDeRepartos } from '../aplicacion/casos-uso/repartos/dependencias-de-repartos.js';
import { ProponerReparto } from '../aplicacion/casos-uso/repartos/proponer-reparto.js';
import { RegistrarReparto } from '../aplicacion/casos-uso/repartos/registrar-reparto.js';
import { RepartosControlador } from '../http/repartos.controlador.js';
import { rutasRepartos } from '../http/repartos.rutas.js';
import { ConfiguracionDeRepartoEnConfiguracion } from '../infraestructura/configuracion-de-reparto-en-configuracion.js';
import { FechasAbiertasEnContabilidadEInventarios } from '../infraestructura/fechas-abiertas.js';
import { SuperficieUtilDeLaFincaEnMediador } from '../infraestructura/superficie-util-de-la-finca-en-mediador.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { BolsaDeLaLocalidadDrizzle } from '../infraestructura/persistencia/bolsa-de-la-localidad.drizzle.js';
import { CiclosParaRepartirDrizzle } from '../infraestructura/persistencia/ciclos-para-repartir.drizzle.js';
import { ConsultasDeRepartosDrizzle } from '../infraestructura/persistencia/consultas-de-repartos.drizzle.js';
import { ReferenciasDeAsignacionesDrizzle } from '../infraestructura/persistencia/referencias-de-asignaciones.drizzle.js';
import { JornalesRepetidosDrizzle } from '../infraestructura/persistencia/jornales-repetidos.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDeRepartosDrizzle } from '../infraestructura/persistencia/repositorio-de-repartos.drizzle.js';

function dependenciasDeRepartos(): DependenciasDeRepartos {
  const { unidadDeTrabajo, auditoria, reloj, publicadorDeEventos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    publicadorDeEventos,
    ciclos: new RepositorioCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    repositorio: new RepositorioDeRepartosDrizzle(),
    consultas: new ConsultasDeRepartosDrizzle(),
    bolsa: new BolsaDeLaLocalidadDrizzle(),
    jornalesRepetidos: new JornalesRepetidosDrizzle(),
    ciclosParaRepartir: new CiclosParaRepartirDrizzle(),
    superficie: new SuperficieUtilDeLaFincaEnMediador(),
    configuracion: new ConfiguracionDeRepartoEnConfiguracion(),
    fechas: new FechasAbiertasEnContabilidadEInventarios(),
    referencias: new ReferenciasDeAsignacionesDrizzle(),
  };
}

/** Raíz de composición de los repartos de la bolsa común: el único lugar donde se eligen las implementaciones. */
export function rutasDeRepartos() {
  const dependencias = dependenciasDeRepartos();
  return rutasRepartos(
    new RepartosControlador({
      listar: new ListarRepartos(dependencias),
      obtener: new ObtenerReparto(dependencias),
      proponer: new ProponerReparto(dependencias),
      registrar: new RegistrarReparto(dependencias),
      anular: new AnularReparto(dependencias),
    }),
  );
}
