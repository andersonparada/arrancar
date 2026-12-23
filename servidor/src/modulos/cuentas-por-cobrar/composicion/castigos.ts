import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import type { DependenciasDeCastigos } from '../aplicacion/apoyo/castigos/dependencias-de-castigos.js';
import { AnularCastigo } from '../aplicacion/casos-uso/castigos/anular-castigo.js';
import { AnularRecuperacion } from '../aplicacion/casos-uso/castigos/anular-recuperacion.js';
import {
  AbrirArchivoDeCastigo,
  AdjuntarArchivoDeCastigo,
} from '../aplicacion/casos-uso/castigos/archivo-del-castigo.js';
import { ListarCastigos, ObtenerCastigo } from '../aplicacion/casos-uso/castigos/leer-castigos.js';
import { ProponerCastigo } from '../aplicacion/casos-uso/castigos/proponer-castigo.js';
import { RegistrarCastigo } from '../aplicacion/casos-uso/castigos/registrar-castigo.js';
import { RegistrarRecuperacion } from '../aplicacion/casos-uso/castigos/registrar-recuperacion.js';
import { CastigosControlador } from '../http/castigos.controlador.js';
import { rutasDeCastigos } from '../http/castigos.rutas.js';
import { conAvisoDeConsultaLenta } from '../infraestructura/aviso-de-consulta-lenta.js';
import { CabidaDeMovimientosDrizzle } from '../infraestructura/persistencia/cabida-de-movimientos.drizzle.js';
import { RastrosDeArchivosDrizzle } from '../infraestructura/persistencia/rastros-de-archivos.drizzle.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { EmpresaDelCastigoDrizzle } from '../infraestructura/empresa-del-castigo.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { ConsultasDeCastigosDrizzle } from '../infraestructura/persistencia/consultas-de-castigos.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { NumeradorDeCastigosDrizzle } from '../infraestructura/persistencia/numerador-de-castigos.drizzle.js';
import { RepositorioDeCastigosDrizzle } from '../infraestructura/persistencia/repositorio-de-castigos.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

function dependenciasDeCastigar(): DependenciasDeCastigos {
  const { publicadorDeEventos, auditoria, reloj, correlativos, documentos, unidadDeTrabajo } =
    dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(conAvisoDeConsultaLenta(unidadDeTrabajo)),
    publicadorEventos: publicadorDeEventos,
    auditoria,
    reloj,
    archivos: documentos,
    rastros: new RastrosDeArchivosDrizzle(),
    cabida: new CabidaDeMovimientosDrizzle(),
    castigos: new RepositorioDeCastigosDrizzle(),
    lecturas: new ConsultasDeCastigosDrizzle(),
    numerador: new NumeradorDeCastigosDrizzle(correlativos),
    empresa: new EmpresaDelCastigoDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(),
    consultas: new ConsultasDeDocumentosDrizzle(),
    movimientos: new MovimientosDeDocumentosDrizzle(),
    libro: new LibroDeVentasEnMediador(),
    cargaInicial: new CargaInicialEnMediador(),
  };
}

/** Raíz de composición de los castigos de cartera y sus recuperaciones. */
export function rutasDeCastigosComponidas(): FastifyPluginAsync {
  const dependencias = dependenciasDeCastigar();
  return rutasDeCastigos(
    new CastigosControlador({
      listar: new ListarCastigos(dependencias),
      obtener: new ObtenerCastigo(dependencias),
      // La propuesta corre como consulta de solo lectura: no puede tomar el bloqueo de la carga inicial.
      proponer: new ProponerCastigo({
        ...dependencias,
        cargaInicial: new CargaInicialEnMediador({ sinBloqueo: true }),
      }),
      registrar: new RegistrarCastigo(dependencias),
      anular: new AnularCastigo(dependencias),
      recuperar: new RegistrarRecuperacion(dependencias),
      anularRecuperacion: new AnularRecuperacion(dependencias),
      adjuntar: new AdjuntarArchivoDeCastigo(dependencias),
      abrirArchivo: new AbrirArchivoDeCastigo(dependencias),
    }),
  );
}
