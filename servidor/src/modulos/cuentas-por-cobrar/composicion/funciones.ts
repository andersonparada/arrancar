import type { FastifyPluginAsync } from 'fastify';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { obtenerRegistroModulos } from '../../core/modulos-sistema/registro-global.js';
import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/cuentas-por-cobrar.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { CambiarFunciones } from '../aplicacion/casos-uso/funciones/cambiar-funciones.js';
import { ObtenerFunciones } from '../aplicacion/casos-uso/funciones/obtener-funciones.js';
import { RevisorAlApagar } from '../aplicacion/funciones/revisor-al-apagar.js';
import { RevisorAlEncender } from '../aplicacion/funciones/revisor-al-encender.js';
import { ModulosParaEncenderEnRegistro } from '../infraestructura/modulos-para-encender.js';
import { LimiteDeFallosPorUsuario } from '../aplicacion/funciones/limite-de-fallos-por-usuario.js';
import { PreparadorDeAutorizacion } from '../aplicacion/funciones/preparador-de-autorizacion.js';
import { SegundaPersona } from '../aplicacion/funciones/segunda-persona.js';
import { GuardiaDeFunciones } from '../aplicacion/guardia-de-funciones.js';
import { ResponderSiCompensarReemplazaLaLiquidacion } from '../aplicacion/manejadores/responder-si-compensar-reemplaza-la-liquidacion.js';
import { ResponderAdmiteDocumentosNuevos } from '../aplicacion/manejadores/responder-admite-documentos-nuevos.js';
import { valoresDeSesionDe } from '../dominio/funciones-de-empresa.js';
import { FuncionesControlador } from '../http/funciones.controlador.js';
import { rutasDeFunciones } from '../http/funciones.rutas.js';
import { PersonasDeLaEmpresaEnIdentidad } from '../infraestructura/personas-de-la-empresa-en-identidad.js';
import { AutorizacionesDeFuncionesDrizzle } from '../infraestructura/persistencia/autorizaciones-de-funciones.drizzle.js';
import { CandadoDeFuncionesDrizzle } from '../infraestructura/persistencia/candado-de-funciones.drizzle.js';
import { NovedadesDeAccesoDrizzle } from '../infraestructura/persistencia/novedades-de-acceso.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { ConsultasParaApagarDrizzle } from '../infraestructura/persistencia/consultas-para-apagar.drizzle.js';
import { FuncionesDeLaEmpresaDrizzle } from '../infraestructura/persistencia/funciones-de-la-empresa.drizzle.js';
import { InventariosPeriodicosDrizzle } from '../infraestructura/persistencia/inventarios-periodicos.drizzle.js';

const PERMISO_PARA_CONFIGURAR = 'cuentas-por-cobrar.funciones.configurar';

/** Un solo contador de fallos para todo el proceso: es lo que frena a varios atacantes sobre el mismo usuario. */
const limiteDeFallos = new LimiteDeFallosPorUsuario();

/** El guardia que todo caso de uso de Ventas y cobros recibe: comprueba su función antes de hacer nada. */
export function guardiaDeFunciones(unidadDeTrabajo = dependenciasCompartidas().unidadDeTrabajo): GuardiaDeFunciones {
  return new GuardiaDeFunciones({
    unidadDeTrabajo,
    funciones: new FuncionesDeLaEmpresaDrizzle(),
    candado: new CandadoDeFuncionesDrizzle(),
  });
}

/** La segunda persona que se identifica en el momento, con el permiso que la operación pide. */
export function preparadorDeSegundaPersona(
  guardia: GuardiaDeFunciones,
  permiso: string,
  textos?: { requerida: string },
): PreparadorDeAutorizacion {
  return new PreparadorDeAutorizacion({
    guardia,
    segundaPersona: new SegundaPersona(new PersonasDeLaEmpresaEnIdentidad(), permiso),
    perdidas: new ConsultasDeAutorizantesDrizzle(),
    novedades: new NovedadesDeAccesoDrizzle(),
    permiso,
    limite: limiteDeFallos,
    auditoria: dependenciasCompartidas().auditoria,
    ...(textos ? { textos } : {}),
  });
}

function casoDeUsoParaCambiar(guardia: GuardiaDeFunciones): CambiarFunciones {
  const { auditoria, reloj } = dependenciasCompartidas();
  return new CambiarFunciones({
    guardia,
    funciones: new FuncionesDeLaEmpresaDrizzle(),
    candado: new CandadoDeFuncionesDrizzle(),
    revisor: new RevisorAlApagar(new ConsultasParaApagarDrizzle()),
    encendido: new RevisorAlEncender(new ModulosParaEncenderEnRegistro()),
    autorizacion: preparadorDeSegundaPersona(guardia, PERMISO_PARA_CONFIGURAR),
    autorizaciones: new AutorizacionesDeFuncionesDrizzle(),
    inventarios: new InventariosPeriodicosDrizzle(),
    auditoria,
    reloj,
  });
}

/** Compensar se ofrece cuando su permiso deja de estar en preparación. */
const compensarSeOfrece = (): boolean =>
  obtenerRegistroModulos()
    .obtener('cuentas-por-cobrar')
    ?.permisos.some((p) => p.clave === 'cuentas-por-cobrar.compensaciones.crear' && !p.enPreparacion) ?? false;

/** Raíz de composición de las funciones de la empresa: sus rutas y las respuestas a lo que Libro de ventas pregunta. */
export function rutasDeFuncionesComponidas(): FastifyPluginAsync {
  const guardia = guardiaDeFunciones();
  const funciones = new FuncionesDeLaEmpresaDrizzle();
  const responder = new ResponderAdmiteDocumentosNuevos({ guardia, funciones });
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.admite_documentos_nuevos', (_datos, operador) =>
    responder.ejecutar(operador, {}),
  );
  const siCompensar = new ResponderSiCompensarReemplazaLaLiquidacion({
    ...{ guardia, funciones, compensarSeOfrece },
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
  });
  mediador.atender(
    'cuentas-por-cobrar',
    'cuentas-por-cobrar.compensacion_reemplaza_a_la_liquidacion',
    (_datos, operador) => siCompensar.ejecutar(operador, {}),
  );
  return rutasDeFunciones(
    new FuncionesControlador({
      obtener: new ObtenerFunciones({ guardia, funciones }),
      cambiar: casoDeUsoParaCambiar(guardia),
    }),
  );
}

/**
 * Lo que la sesión sabe de las funciones, para que el cliente oculte el menú. Corre dentro de una unidad de trabajo
 * con la empresa activa (`DefinicionModulo.valoresDeSesion`); sin fila no dice nada y el cliente asume «apagado».
 */
export async function valoresDeSesionDeFunciones(_contexto: ContextoEmpresa): Promise<Record<string, unknown>> {
  const funciones = await new FuncionesDeLaEmpresaDrizzle().leer();
  return funciones ? valoresDeSesionDe(funciones) : {};
}
