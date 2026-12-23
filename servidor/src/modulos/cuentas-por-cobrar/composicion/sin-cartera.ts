import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { IngresarSinAuxiliar } from '../aplicacion/casos-uso/documentos/ingresar-sin-auxiliar.js';
import { ListarSinCartera, ObtenerSinAclarar } from '../aplicacion/casos-uso/documentos/listar-sin-cartera.js';
import { rutasSinCartera } from '../http/sin-cartera.rutas.js';
import { CondicionesDeClientesDrizzle } from '../infraestructura/persistencia/condiciones-de-clientes.drizzle.js';
import { SaldosAlCorteDrizzle } from '../infraestructura/persistencia/saldos-al-corte.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { PlazoPorOmisionEnConfiguracion } from '../infraestructura/plazo-por-omision-en-configuracion.js';
import { LibroSinCarteraEnMediador } from '../infraestructura/sin-cartera-en-mediador.js';
import { guardiaDeFunciones } from './funciones.js';

/** Raíz de composición de la bandeja «Por cobrar sin cartera». */
export function rutasSinCarteraComponidas(): FastifyPluginAsync {
  const guardia = guardiaDeFunciones();
  const { auditoria, reloj, publicadorDeEventos } = dependenciasCompartidas();
  const libro = new LibroSinCarteraEnMediador();
  return rutasSinCartera({
    listar: new ListarSinCartera({ guardia, libro }),
    sinAclarar: new ObtenerSinAclarar({ guardia, libro }),
    ingresar: new IngresarSinAuxiliar({
      guardia,
      libro,
      documentos: new RepositorioDeDocumentosDrizzle(),
      condiciones: new CondicionesDeClientesDrizzle(),
      plazo: new PlazoPorOmisionEnConfiguracion(),
      saldos: new SaldosAlCorteDrizzle(),
      auditoria,
      publicadorEventos: publicadorDeEventos,
      reloj,
    }),
  });
}
