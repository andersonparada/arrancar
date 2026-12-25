import type { FastifyPluginAsync } from 'fastify';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { Autorizantes } from '../aplicacion/apoyo/autorizaciones/autorizantes.js';
import { AnularAjusteDeConteo } from '../aplicacion/casos-uso/conteos-de-valores/anular-ajuste-de-conteo.js';
import { ContarElDinero } from '../aplicacion/casos-uso/conteos-de-valores/contar-el-dinero.js';
import { ListarConteos, ObtenerConteo } from '../aplicacion/casos-uso/conteos-de-valores/leer-conteos.js';
import { RegistrarAjusteDeConteo } from '../aplicacion/casos-uso/conteos-de-valores/registrar-ajuste-de-conteo.js';
import { ConteosDeValoresControlador } from '../http/conteos-de-valores.controlador.js';
import { rutasDeConteosDeValores } from '../http/conteos-de-valores.rutas.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { RepositorioDeAjustesDeConteoDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes-de-conteo.drizzle.js';
import { RepositorioDeConteosDrizzle } from '../infraestructura/persistencia/repositorio-de-conteos-de-valores.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Raíz de composición de los conteos del dinero guardado y sus ajustes (CXC-DG-C). */
export function rutasDeConteosDeValoresComponidas(): FastifyPluginAsync {
  const { auditoria, reloj, publicadorDeEventos: publicadorEventos } = dependenciasCompartidas();
  const autorizantes = new Autorizantes({
    accesos: new ConsultasDeAccesosACajasDrizzle(),
    autorizantes: new ConsultasDeAutorizantesDrizzle(),
    permisosDeUsuario,
  });
  const dependencias = {
    ...{ guardia: guardiaDeFunciones(), auditoria, reloj, publicadorEventos, autorizantes, permisosDeUsuario },
    periodos: new PeriodosContablesEnMediador(),
    conteos: new RepositorioDeConteosDrizzle(),
    ajustes: new RepositorioDeAjustesDeConteoDrizzle(),
    dinero: new DineroGuardadoDrizzle(),
  };
  return rutasDeConteosDeValores(
    new ConteosDeValoresControlador({
      contar: new ContarElDinero(dependencias),
      listar: new ListarConteos(dependencias),
      obtener: new ObtenerConteo(dependencias),
      ajustar: new RegistrarAjusteDeConteo(dependencias),
      anularAjuste: new AnularAjusteDeConteo(dependencias),
    }),
  );
}
