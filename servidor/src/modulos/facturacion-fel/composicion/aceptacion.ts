import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { CruzarConLaSat } from '../aplicacion/casos-uso/aceptacion/cruzar-con-la-sat.js';
import { MarcarAceptacion } from '../aplicacion/casos-uso/aceptacion/marcar-aceptacion.js';
import { ResponderPendientesDeLaSat } from '../aplicacion/casos-uso/aceptacion/responder-pendientes-de-la-sat.js';
import { AceptacionEnMediador } from '../infraestructura/aceptacion-en-mediador.js';
import { RepositorioDeAceptacionDrizzle } from '../infraestructura/persistencia/repositorio-de-aceptacion.drizzle.js';
import { RepositorioDeConexionesDrizzle } from '../infraestructura/persistencia/repositorio-de-conexiones.drizzle.js';

export function casosDeAceptacion({ unidadDeTrabajo, auditoria }: DependenciasCompartidas) {
  const enMediador = new AceptacionEnMediador();
  const comunes = {
    ...{ unidadDeTrabajo, auditoria },
    aceptacion: new RepositorioDeAceptacionDrizzle(),
    conexiones: new RepositorioDeConexionesDrizzle(),
    avisos: enMediador,
  };
  return {
    marcar: new MarcarAceptacion(comunes),
    cruzar: new CruzarConLaSat({
      ...comunes,
      laSat: enMediador,
      ahora: () => new Date(),
      diasParaRevisar: (operador) =>
        configuracion.lector.obtener<number>('facturacion-fel.aceptacion.dias_para_revisar', operador),
    }),
  };
}

/** Lo que falta de la SAT entra en la revisión de la declaración del mes. */
export function responderPendientesDeLaSat({ unidadDeTrabajo }: DependenciasCompartidas): void {
  const pendientes = new ResponderPendientesDeLaSat({
    unidadDeTrabajo,
    aceptacion: new RepositorioDeAceptacionDrizzle(),
  });
  mediador.responder('facturacion-fel', 'libro-de-compras.cifras_para_la_declaracion', (datos, operador) =>
    pendientes.ejecutar(operador, datos),
  );
}
