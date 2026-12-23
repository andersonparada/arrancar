import '../../core/contratos/cultivos.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import {
  AbrirActaDePerdida,
  AdjuntarPrimeraActaDePerdida,
  SubirActaDePerdida,
} from '../aplicacion/casos-uso/perdidas/acta-de-perdida.js';
import type { DependenciasDelActa } from '../aplicacion/casos-uso/perdidas/acta-de-perdida.js';
import { AnularPerdida } from '../aplicacion/casos-uso/perdidas/anular-perdida.js';
import { ListarPerdidas } from '../aplicacion/casos-uso/perdidas/listar-perdidas.js';
import { ObtenerPerdida } from '../aplicacion/casos-uso/perdidas/obtener-perdida.js';
import { RegistrarPerdida } from '../aplicacion/casos-uso/perdidas/registrar-perdida.js';
import { PerdidasControlador } from '../http/perdidas.controlador.js';
import { rutasPerdidas } from '../http/perdidas.rutas.js';
import { FechaDeInicioEnMediador } from '../infraestructura/fecha-de-inicio-en-mediador.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasDePerdidasDrizzle } from '../infraestructura/persistencia/consultas-de-perdidas.drizzle.js';
import { ConsultasParaCostearDrizzle } from '../infraestructura/persistencia/consultas-para-costear.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDePerdidasDrizzle } from '../infraestructura/persistencia/repositorio-de-perdidas.drizzle.js';

function dependenciasDePerdidas(): DependenciasDelActa {
  const { unidadDeTrabajo, auditoria, reloj, correlativos, publicadorDeEventos, documentos } =
    dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    correlativos,
    publicadorDeEventos,
    documentos,
    ciclos: new RepositorioCiclosDrizzle(),
    repositorio: new RepositorioDePerdidasDrizzle(),
    consultas: new ConsultasDePerdidasDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    costos: new ConsultasParaCostearDrizzle(),
    fechaDeInicio: new FechaDeInicioEnMediador(),
  };
}

/** Raíz de composición de las pérdidas: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDePerdidas() {
  const dependencias = dependenciasDePerdidas();
  return rutasPerdidas(
    new PerdidasControlador({
      listar: new ListarPerdidas(dependencias),
      obtener: new ObtenerPerdida(dependencias),
      registrar: new RegistrarPerdida(dependencias),
      anular: new AnularPerdida(dependencias),
      adjuntarPrimeraActa: new AdjuntarPrimeraActaDePerdida(dependencias),
      subirActa: new SubirActaDePerdida(dependencias),
      abrirActa: new AbrirActaDePerdida(dependencias),
    }),
  );
}
