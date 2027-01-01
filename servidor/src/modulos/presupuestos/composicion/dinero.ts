import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AjustarImpuesto, VolverAlCalculado } from '../aplicacion/casos-uso/dinero/ajustar-impuesto.js';
import { ConsultarDinero } from '../aplicacion/casos-uso/dinero/consultar-dinero.js';
import { DeshacerMarca } from '../aplicacion/casos-uso/dinero/deshacer-marca.js';
import { LectorDeDatosDelDinero } from '../aplicacion/casos-uso/dinero/leer-datos.js';
import { MarcarPrevisto } from '../aplicacion/casos-uso/dinero/marcar-previsto.js';
import { QuitarAtrasados } from '../aplicacion/casos-uso/dinero/quitar-atrasados.js';
import { ExportarDinero } from '../aplicacion/casos-uso/dinero/exportar-dinero.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import { EscritorDeContraRealExceljs } from '../infraestructura/escritor-de-contra-real.exceljs.js';
import { IdentidadDeLaEmpresaEnMediador } from '../infraestructura/identidad-de-la-empresa-en-mediador.js';
import { rutasDelDinero } from '../http/dinero.rutas.js';
import { ConfiguracionDelDineroEnConfiguracion } from '../infraestructura/configuracion-del-dinero.js';
import { ComprasParaDineroDrizzle } from '../infraestructura/persistencia/compras-para-dinero.drizzle.js';
import { EnlacesContablesDrizzle } from '../infraestructura/persistencia/enlaces-contables.drizzle.js';
import { PlanDelDineroDrizzle } from '../infraestructura/persistencia/plan-del-dinero.drizzle.js';
import { RepositorioDeDineroDrizzle } from '../infraestructura/persistencia/repositorio-de-dinero.drizzle.js';
import { LoPedidoEnMediador } from '../infraestructura/lo-pedido-en-mediador.js';
import { VecinosDelDineroEnMediador } from '../infraestructura/vecinos-del-dinero.js';

function exportador(consultar: ConsultarDinero) {
  return new ExportarDinero({
    consultar,
    identidad: new IdentidadDeLaEmpresaEnMediador(),
    escritor: new EscritorDeContraRealExceljs(),
    hoy: () => fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION),
  });
}

/** Raíz de composición de «Dinero por mes». */
export function rutasDeDinero() {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  const lector = new LectorDeDatosDelDinero({
    reloj,
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
    plan: new PlanDelDineroDrizzle(),
    compras: new ComprasParaDineroDrizzle(),
    contabilidad: new EnlacesContablesDrizzle(),
    vecinos: new VecinosDelDineroEnMediador(),
    pedido: new LoPedidoEnMediador(),
    configuracion: new ConfiguracionDelDineroEnConfiguracion(),
  });
  const marcas = { unidadDeTrabajo, auditoria, repositorio: new RepositorioDeDineroDrizzle(), lector };
  const marcar = new MarcarPrevisto(marcas);
  const consultar = new ConsultarDinero({ unidadDeTrabajo, lector });
  return rutasDelDinero({
    consultar,
    exportar: exportador(consultar),
    marcar,
    quitarAtrasados: new QuitarAtrasados({ ...marcas, marcar }),
    deshacer: new DeshacerMarca(marcas),
    ajustar: new AjustarImpuesto(marcas),
    volver: new VolverAlCalculado(marcas),
  });
}
