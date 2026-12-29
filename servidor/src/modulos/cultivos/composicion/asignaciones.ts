import '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import { movimientosLigadosACostos } from '../dominio/ligas-de-asignaciones.js';
import { asignacionesDeLosMovimientos } from '../infraestructura/persistencia/movimientos-ligados.consulta.js';
import '../../core/contratos/bancos.contratos.js';
import '../../core/contratos/cultivos.contratos.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import '../../core/contratos/parcelas.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularAsignacion } from '../aplicacion/casos-uso/asignaciones/anular-asignacion.js';
import { AsignarCosto } from '../aplicacion/casos-uso/asignaciones/asignar-costo.js';
import { ListarAsignaciones, ObtenerAsignacion } from '../aplicacion/casos-uso/asignaciones/consultar-asignaciones.js';
import type { DependenciasDeAsignaciones } from '../aplicacion/casos-uso/asignaciones/dependencias-de-asignaciones.js';
import { ListarPorAsignar } from '../aplicacion/casos-uso/asignaciones/listar-por-asignar.js';
import { RegistrarRentaEnEspecie } from '../aplicacion/casos-uso/asignaciones/registrar-renta-en-especie.js';
import { RechazarCambioDeContrato } from '../aplicacion/casos-uso/avisos/rechazar-cambio-de-contrato.js';
import { RechazarConAsignaciones } from '../aplicacion/casos-uso/asignaciones/rechazar-con-asignaciones.js';
import { AsignacionesControlador } from '../http/asignaciones.controlador.js';
import { rutasAsignaciones } from '../http/asignaciones.rutas.js';
import { ConfiguracionDeRentaEnConfiguracion } from '../infraestructura/configuracion-de-renta-en-configuracion.js';
import { CosechadoParaRentaDrizzle } from '../infraestructura/persistencia/cosechado-para-renta.drizzle.js';
import { RentasDelCicloDrizzle } from '../infraestructura/persistencia/rentas-del-ciclo.drizzle.js';
import { ContratosDeRentaEnMediador } from '../infraestructura/renta-en-especie-en-mediador.js';
import { ConfiguracionDeAsignacionesEnConfiguracion } from '../infraestructura/configuracion-de-asignaciones-en-configuracion.js';
import { FechaDeInicioContableEnMediador } from '../infraestructura/fecha-de-inicio-contable-en-mediador.js';
import { FechaDeInicioEnMediador } from '../infraestructura/fecha-de-inicio-en-mediador.js';
import { FechasAbiertasEnContabilidadEInventarios } from '../infraestructura/fechas-abiertas.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { BolsaDeLaLocalidadDrizzle } from '../infraestructura/persistencia/bolsa-de-la-localidad.drizzle.js';
import { ConfiguracionDeYaContadoEnConfiguracion } from '../infraestructura/configuracion-de-ya-contado-en-configuracion.js';
import { ConsultasDeComprasYaContadasDrizzle } from '../infraestructura/persistencia/consultas-de-compras-ya-contadas.drizzle.js';
import { ConsultasDeAsignacionesDrizzle } from '../infraestructura/persistencia/consultas-de-asignaciones.drizzle.js';
import { ConsultasPorAsignarDrizzle } from '../infraestructura/persistencia/consultas-por-asignar.drizzle.js';
import { ContadorDeAsignacionesDrizzle } from '../infraestructura/persistencia/contador-de-asignaciones.drizzle.js';
import { OrigenesDeCostoDrizzle } from '../infraestructura/persistencia/origenes-de-costo.drizzle.js';
import { ReferenciasDeAsignacionesDrizzle } from '../infraestructura/persistencia/referencias-de-asignaciones.drizzle.js';
import { RentasDeContratoDrizzle } from '../infraestructura/persistencia/rentas-de-contrato.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDeAsignacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-asignaciones.drizzle.js';

function dependenciasDeAsignaciones(): DependenciasDeAsignaciones {
  const { unidadDeTrabajo, auditoria, reloj, correlativos, publicadorDeEventos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    correlativos,
    publicadorDeEventos,
    ciclos: new RepositorioCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    repositorio: new RepositorioDeAsignacionesDrizzle(),
    consultas: new ConsultasDeAsignacionesDrizzle(),
    origenes: new OrigenesDeCostoDrizzle(),
    porAsignar: new ConsultasPorAsignarDrizzle(),
    contador: new ContadorDeAsignacionesDrizzle(),
    fechas: new FechasAbiertasEnContabilidadEInventarios(),
    fechaDeInicio: new FechaDeInicioEnMediador(),
    fechaDeInicioContable: new FechaDeInicioContableEnMediador(),
    configuracionDeAvisos: new ConfiguracionDeAsignacionesEnConfiguracion(),
    referencias: new ReferenciasDeAsignacionesDrizzle(),
    bolsa: new BolsaDeLaLocalidadDrizzle(),
  };
}

/**
 * Los avisos del Libro de compras y de Bancos: quien anula o elimina un documento, o cambia un movimiento, no puede
 * hacerlo mientras tenga costos asignados. Con el módulo de Cultivos apagado el mediador no los entrega: entonces lo
 * impiden los disparadores de la migración `ct_ori` (anular o cambiar, salvo la referencia) y las llaves `no action` (eliminar).
 */
export function escucharAvisosDeOrigenes(dependencias: DependenciasDeAsignaciones): void {
  const rechazar = new RechazarConAsignaciones(dependencias);
  mediador.escuchar('cultivos', 'libro-de-compras.documento_por_anular', (aviso, operador) =>
    rechazar.documento(operador, aviso),
  );
  mediador.escuchar('cultivos', 'libro-de-compras.documento_por_eliminar', (aviso, operador) =>
    rechazar.documento(operador, aviso),
  );
  mediador.escuchar('cultivos', 'libro-de-compras.linea_por_marcar_como_inventario', (aviso, operador) =>
    rechazar.linea(operador, aviso),
  );
  // La factura de un recibo saca el IVA del costo: una línea ya asignada se quita antes (FAC-LLEGA).
  mediador.escuchar('cultivos', 'libro-de-compras.recibo_por_respaldar', async ({ lineaIds }, operador) => {
    for (const lineaId of lineaIds) await rechazar.lineaRespaldada(operador, { lineaId });
  });
  mediador.escuchar('cultivos', 'bancos.movimiento_por_cambiar', (aviso, operador) =>
    rechazar.movimiento(operador, aviso),
  );
  responderMovimientosConAsignaciones();
}

/** Con qué costos está ligado un movimiento, para que Bancos no ofrezca lo que aquí o en la base se rechaza. */
function responderMovimientosConAsignaciones(): void {
  mediador.responder('cultivos', 'bancos.movimientos_ligados', async ({ movimientoIds }) =>
    movimientosLigadosACostos(await asignacionesDeLosMovimientos(movimientoIds)),
  );
}

/** El aviso de Parcelas: un contrato con renta en especie devengada no se anula ni se cambia dejándola sin sustento. */
export function escucharAvisoDeContratos(dependencias: Pick<DependenciasDeAsignaciones, 'unidadDeTrabajo'>): void {
  const rechazar = new RechazarCambioDeContrato({ ...dependencias, rentas: new RentasDeContratoDrizzle() });
  mediador.escuchar('cultivos', 'parcelas.contrato_por_cambiar', (aviso, operador) =>
    rechazar.ejecutar(operador, aviso),
  );
}

/** Raíz de composición de las asignaciones y la bandeja: el único lugar donde se eligen las implementaciones. */
export function rutasDeAsignaciones() {
  const dependencias = dependenciasDeAsignaciones();
  escucharAvisosDeOrigenes(dependencias);
  escucharAvisoDeContratos(dependencias);
  return rutasAsignaciones(
    new AsignacionesControlador({
      listar: new ListarAsignaciones(dependencias),
      obtener: new ObtenerAsignacion(dependencias),
      asignar: new AsignarCosto(dependencias),
      anular: new AnularAsignacion(dependencias),
      registrarRenta: new RegistrarRentaEnEspecie({
        ...dependencias,
        contratos: new ContratosDeRentaEnMediador(),
        cosechado: new CosechadoParaRentaDrizzle(),
        rentas: new RentasDelCicloDrizzle(),
        configuracion: new ConfiguracionDeRentaEnConfiguracion(),
      }),
      porAsignar: new ListarPorAsignar(dependencias, {
        configuracion: new ConfiguracionDeYaContadoEnConfiguracion(),
        consultas: new ConsultasDeComprasYaContadasDrizzle(),
      }),
    }),
  );
}
