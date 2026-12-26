import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnotarAcuse } from '../aplicacion/casos-uso/informes/anotar-acuse.js';
import { AnularInforme } from '../aplicacion/casos-uso/informes/anular-informe.js';
import { ListarInformes } from '../aplicacion/casos-uso/informes/listar-informes.js';
import { RegistrarInforme } from '../aplicacion/casos-uso/informes/registrar-informe.js';
import { InformesControlador } from '../http/informes.controlador.js';
import { rutasDeInformes } from '../http/informes.rutas.js';
import { InformesDrizzle } from '../infraestructura/persistencia/informes.drizzle.js';
import { RepositorioDeDescuentosDrizzle } from '../infraestructura/persistencia/repositorio-de-descuentos.drizzle.js';

/** Raíz de composición de los informes al juzgado. */
export function rutasDeInformesComponidas(): FastifyPluginAsyncZod {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo,
    auditoria,
    reloj,
    descuentos: new RepositorioDeDescuentosDrizzle(),
    informes: new InformesDrizzle(),
  };
  return rutasDeInformes(
    new InformesControlador({
      listar: new ListarInformes(dependencias),
      registrar: new RegistrarInforme(dependencias),
      acuse: new AnotarAcuse(dependencias),
      anular: new AnularInforme(dependencias),
    }),
  );
}
