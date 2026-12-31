import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { EnviarOrdenPorCorreo } from '../aplicacion/casos-uso/envio/enviar-orden-por-correo.js';
import { GenerarPdfDeOrden } from '../aplicacion/casos-uso/envio/generar-pdf-de-orden.js';
import { PrepararEnvioDeOrden } from '../aplicacion/casos-uso/envio/preparar-envio.js';
import {
  ListarPedidosAnteriores,
  ObtenerOpcionesDeOrden,
} from '../aplicacion/casos-uso/formulario/consultar-formulario.js';
import { PantallasControlador } from '../http/pantallas.controlador.js';
import { rutasDePantallas } from '../http/pantallas.rutas.js';
import { GeneradorPdfkitDeOrden } from '../infraestructura/pdf/generador-pdfkit-de-orden.js';
import { CatalogoDeComprasDrizzle } from '../infraestructura/persistencia/catalogo-de-compras.drizzle.js';
import { ConsultasDeFormularioDrizzle } from '../infraestructura/persistencia/consultas-de-formulario.drizzle.js';
import { ConsultasOrdenesDrizzle } from '../infraestructura/persistencia/consultas-ordenes.drizzle.js';
import { DatosDelEnvioDrizzle } from '../infraestructura/persistencia/datos-del-envio.drizzle.js';
import { MonedasDeLaOrdenEnMediador } from '../infraestructura/vecinos-en-mediador.js';

function dependenciasDelFormulario() {
  return {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    formulario: new ConsultasDeFormularioDrizzle(),
    catalogo: new CatalogoDeComprasDrizzle(),
    monedas: new MonedasDeLaOrdenEnMediador(),
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
  };
}

/** Raíz de composición de lo que usan las pantallas: opciones del formulario, el PDF y el envío. */
export function rutasDeLasPantallas() {
  const { unidadDeTrabajo, bandeja } = dependenciasCompartidas();
  const formulario = dependenciasDelFormulario();
  const papel = { unidadDeTrabajo, consultas: new ConsultasOrdenesDrizzle(), datos: new DatosDelEnvioDrizzle() };
  const generador = new GeneradorPdfkitDeOrden();
  return rutasDePantallas(
    new PantallasControlador({
      opciones: new ObtenerOpcionesDeOrden(formulario),
      anteriores: new ListarPedidosAnteriores(formulario),
      pdf: new GenerarPdfDeOrden({ ...papel, generador }),
      envio: new PrepararEnvioDeOrden(papel),
      correo: new EnviarOrdenPorCorreo({ ...papel, generador, bandeja }),
    }),
  );
}
