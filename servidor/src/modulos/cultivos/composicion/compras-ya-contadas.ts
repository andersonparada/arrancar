import '../../core/contratos/empresas.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ListarComprasYaContadas } from '../aplicacion/casos-uso/ya-contado/consultar-compras-ya-contadas.js';
import type { DependenciasDeYaContado } from '../aplicacion/casos-uso/ya-contado/dependencias-de-ya-contado.js';
import { DeshacerCompraYaContada } from '../aplicacion/casos-uso/ya-contado/deshacer-compra-ya-contada.js';
import { MarcarCompraYaContada } from '../aplicacion/casos-uso/ya-contado/marcar-compra-ya-contada.js';
import { ObtenerOpcionesDeYaContado } from '../aplicacion/casos-uso/ya-contado/obtener-opciones-de-ya-contado.js';
import { ComprasYaContadasControlador } from '../http/compras-ya-contadas.controlador.js';
import { rutasComprasYaContadas } from '../http/compras-ya-contadas.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ConfiguracionDeYaContadoEnConfiguracion } from '../infraestructura/configuracion-de-ya-contado-en-configuracion.js';
import { FechaDeInicioContableEnMediador } from '../infraestructura/fecha-de-inicio-contable-en-mediador.js';
import { FechaDeInicioEnMediador } from '../infraestructura/fecha-de-inicio-en-mediador.js';
import { MesesContablesEnMediador } from '../infraestructura/meses-contables-en-mediador.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasDeComprasYaContadasDrizzle } from '../infraestructura/persistencia/consultas-de-compras-ya-contadas.drizzle.js';
import { OrigenesDeCostoDrizzle } from '../infraestructura/persistencia/origenes-de-costo.drizzle.js';
import { ReferenciasDeSaldoInicialDrizzle } from '../infraestructura/persistencia/referencias-de-saldo-inicial.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDeComprasYaContadasDrizzle } from '../infraestructura/persistencia/repositorio-de-compras-ya-contadas.drizzle.js';

function dependenciasDeYaContado(): DependenciasDeYaContado {
  const { unidadDeTrabajo, auditoria, reloj, publicadorDeEventos } = dependenciasCompartidas();
  return {
    ...{ unidadDeTrabajo, auditoria, reloj, publicadorDeEventos },
    ciclos: new RepositorioCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    origenes: new OrigenesDeCostoDrizzle(),
    repositorio: new RepositorioDeComprasYaContadasDrizzle(),
    consultas: new ConsultasDeComprasYaContadasDrizzle(),
    configuracion: new ConfiguracionDeYaContadoEnConfiguracion(),
    referencias: new ReferenciasDeSaldoInicialDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    fechaDeInicio: new FechaDeInicioEnMediador(),
    fechaDeInicioContable: new FechaDeInicioContableEnMediador(),
    mesesContables: new MesesContablesEnMediador(),
  };
}

/** Raíz de composición de «ya está contado». */
export function rutasDeComprasYaContadas() {
  const dependencias = dependenciasDeYaContado();
  return rutasComprasYaContadas(
    new ComprasYaContadasControlador({
      listar: new ListarComprasYaContadas(dependencias),
      opciones: new ObtenerOpcionesDeYaContado(dependencias),
      marcar: new MarcarCompraYaContada(dependencias),
      deshacer: new DeshacerCompraYaContada(dependencias),
    }),
  );
}
