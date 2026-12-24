import '../../core/contratos/cultivos.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularLabor } from '../aplicacion/casos-uso/labores/anular-labor.js';
import type { DependenciasDeLabores } from '../aplicacion/casos-uso/labores/dependencias-de-labores.js';
import { ManoDeObraDelCiclo } from '../aplicacion/casos-uso/mano-de-obra/mano-de-obra-del-ciclo.js';
import { ManoDeObraEnMediador } from '../infraestructura/mano-de-obra-en-mediador.js';
import { ListarLabores } from '../aplicacion/casos-uso/labores/listar-labores.js';
import { ObtenerCamposRecientes } from '../aplicacion/casos-uso/labores/obtener-campos-recientes.js';
import { ObtenerCostosDelCiclo } from '../aplicacion/casos-uso/labores/obtener-costos-del-ciclo.js';
import { ObtenerLabor } from '../aplicacion/casos-uso/labores/obtener-labor.js';
import { RegistrarLabor } from '../aplicacion/casos-uso/labores/registrar-labor.js';
import { LaboresControlador } from '../http/labores.controlador.js';
import { rutasLabores } from '../http/labores.rutas.js';
import { ConfiguracionDeJornalesEnConfiguracion } from '../infraestructura/configuracion-de-jornales-en-configuracion.js';
import { JornalesDePlanillaEnConfiguracion } from '../infraestructura/jornales-de-planilla-en-configuracion.js';
import { CosechadoParaRentaDrizzle } from '../infraestructura/persistencia/cosechado-para-renta.drizzle.js';
import {
  AvisosDeRentaDelCicloEnMediador,
  ContratosDeRentaEnMediador,
} from '../infraestructura/renta-en-especie-en-mediador.js';
import { ConfiguracionDeRentaEnConfiguracion } from '../infraestructura/configuracion-de-renta-en-configuracion.js';
import { FechaDeInicioEnMediador } from '../infraestructura/fecha-de-inicio-en-mediador.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasDeLaboresDrizzle } from '../infraestructura/persistencia/consultas-de-labores.drizzle.js';
import { ReferenciasDeLaboresDrizzle } from '../infraestructura/persistencia/referencias-de-labores.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDeLaboresDrizzle } from '../infraestructura/persistencia/repositorio-de-labores.drizzle.js';

function dependenciasDeLabores(): DependenciasDeLabores {
  const { unidadDeTrabajo, auditoria, reloj, correlativos, publicadorDeEventos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    correlativos,
    publicadorDeEventos,
    ciclos: new RepositorioCiclosDrizzle(),
    repositorio: new RepositorioDeLaboresDrizzle(),
    consultas: new ConsultasDeLaboresDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    referencias: new ReferenciasDeLaboresDrizzle(),
    configuracion: new ConfiguracionDeJornalesEnConfiguracion(),
    fechaDeInicio: new FechaDeInicioEnMediador(),
    jornales: new JornalesDePlanillaEnConfiguracion(),
  };
}

function avisosDeRenta({ reloj }: DependenciasDeLabores) {
  return new AvisosDeRentaDelCicloEnMediador({
    ciclos: new RepositorioCiclosDrizzle(),
    politica: new ConfiguracionDeRentaEnConfiguracion(),
    contratos: new ContratosDeRentaEnMediador(),
    cosechado: new CosechadoParaRentaDrizzle(),
    reloj,
  });
}

/** Raíz de composición de las labores: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeLabores() {
  const dependencias = dependenciasDeLabores();
  return rutasLabores(
    new LaboresControlador({
      listar: new ListarLabores(dependencias),
      obtener: new ObtenerLabor(dependencias),
      registrar: new RegistrarLabor(dependencias),
      anular: new AnularLabor(dependencias),
      recientes: new ObtenerCamposRecientes(dependencias),
      costos: new ObtenerCostosDelCiclo(
        dependencias,
        avisosDeRenta(dependencias),
        new ManoDeObraDelCiclo(new ManoDeObraEnMediador(), dependencias.configuracion),
      ),
    }),
  );
}
