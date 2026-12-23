import '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AjustarRetencion } from '../aplicacion/casos-uso/retenciones/ajustar-retencion.js';
import { AnularConstancia } from '../aplicacion/casos-uso/retenciones/anular-constancia.js';
import { AnularRetencion } from '../aplicacion/casos-uso/retenciones/anular-retencion.js';
import {
  AbrirArchivoDeConstancia,
  SubirArchivoDeConstancia,
} from '../aplicacion/casos-uso/retenciones/archivo-de-constancia.js';
import { CambiarPeriodoDeAplicacion } from '../aplicacion/casos-uso/retenciones/cambiar-periodo-de-aplicacion.js';
import {
  ListarConstancias,
  ListarRetenciones,
  ObtenerConstancia,
} from '../aplicacion/casos-uso/retenciones/consultar-retenciones.js';
import type { DependenciasDeRetenciones } from '../aplicacion/casos-uso/retenciones/dependencias-de-retenciones.js';
import {
  MarcarRetencionDescontada,
  RegistrarRetencionRecibidaPorOrden,
  ReglasDeRetenciones,
  RetencionesDelCliente,
} from '../aplicacion/casos-uso/retenciones/ordenes-de-retenciones.js';
import { RegistrarConstancia } from '../aplicacion/casos-uso/retenciones/registrar-constancia.js';
import { RegistrarRetencionInformada } from '../aplicacion/casos-uso/retenciones/registrar-retencion-informada.js';
import { RetencionesControlador } from '../http/retenciones.controlador.js';
import { rutasDeLasRetenciones } from '../http/retenciones.rutas.js';
import { dependenciasDeRetenciones } from './dependencias-de-retenciones.js';

const MODULO = 'libro-de-ventas';

/** Las órdenes de §10.1 que atiende Libro de ventas para la cartera; corren en la transacción de quien las manda. */
function atenderLasOrdenes(dependencias: DependenciasDeRetenciones, informar: RegistrarRetencionInformada): void {
  const registrar = new RegistrarRetencionRecibidaPorOrden(informar);
  const descontar = new MarcarRetencionDescontada(dependencias);
  const delCliente = new RetencionesDelCliente(dependencias);
  mediador.atender(MODULO, 'libro-de-ventas.registrar_retencion_recibida', (datos, operador) =>
    registrar.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'libro-de-ventas.marcar_retencion_descontada', (datos, operador) =>
    descontar.ejecutar(operador, datos),
  );
  const reglas = new ReglasDeRetenciones(dependencias);
  mediador.atender(MODULO, 'libro-de-ventas.reglas_de_retenciones', (datos, operador) =>
    reglas.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'libro-de-ventas.retenciones_del_cliente', (datos, operador) =>
    delCliente.ejecutar(operador, datos),
  );
}

/** Raíz de composición de las retenciones y las constancias: sus rutas y las órdenes que atiende. */
export function rutasDeRetencionesComponidas() {
  const dependencias = dependenciasDeRetenciones();
  const informar = new RegistrarRetencionInformada(dependencias);
  atenderLasOrdenes(dependencias, informar);
  return rutasDeLasRetenciones(
    new RetencionesControlador({
      informar,
      ajustar: new AjustarRetencion(dependencias),
      anular: new AnularRetencion(dependencias),
      cambiarPeriodo: new CambiarPeriodoDeAplicacion(dependencias),
      listar: new ListarRetenciones(dependencias),
      registrarConstancia: new RegistrarConstancia(dependencias),
      anularConstancia: new AnularConstancia(dependencias),
      listarConstancias: new ListarConstancias(dependencias),
      obtenerConstancia: new ObtenerConstancia(dependencias),
      subirArchivo: new SubirArchivoDeConstancia(dependencias),
      abrirArchivo: new AbrirArchivoDeConstancia(dependencias),
    }),
  );
}
