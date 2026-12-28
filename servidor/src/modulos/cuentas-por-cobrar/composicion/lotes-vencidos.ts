import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { Autorizantes } from '../aplicacion/apoyo/autorizaciones/autorizantes.js';
import { PreparadorDeVencidos } from '../aplicacion/apoyo/vencidos/preparador-de-vencidos.js';
import { AutorizacionesDeVenta } from '../aplicacion/apoyo/ventas/autorizaciones-de-venta.js';
import { VerLotesVencidos } from '../aplicacion/casos-uso/lotes-vencidos/ver-lotes-vencidos.js';
import { LotesVencidosControlador } from '../http/lotes-vencidos.controlador.js';
import { rutasLotesVencidos } from '../http/lotes-vencidos.rutas.js';
import { ControlesEnConfiguracion } from '../infraestructura/controles-en-configuracion.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { ConsultasDeSolicitantesDrizzle } from '../infraestructura/persistencia/consultas-de-solicitantes.drizzle.js';
import { ConsultasParaVenderDrizzle } from '../infraestructura/persistencia/consultas-para-vender.drizzle.js';
import { LecturasDeInventariosDrizzle } from '../infraestructura/persistencia/lecturas-de-inventarios.drizzle.js';
import { PendientesDeDescargaDrizzle } from '../infraestructura/persistencia/pendientes-de-descarga.drizzle.js';
import { RepositorioDeCajasDrizzle } from '../infraestructura/persistencia/repositorio-de-cajas.drizzle.js';
import { RepositorioDePedidosDrizzle } from '../infraestructura/persistencia/repositorio-de-pedidos.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Calcula lo vencido de una salida: lo usan la vista y la petición de la autorización. */
export function preparadorDeVencidos(): PreparadorDeVencidos {
  return new PreparadorDeVencidos(
    {
      cajas: new RepositorioDeCajasDrizzle(),
      controles: new ControlesEnConfiguracion(),
      reloj: dependenciasCompartidas().reloj,
      paraVender: new ConsultasParaVenderDrizzle(),
      pedidos: new RepositorioDePedidosDrizzle(),
      pendientes: new PendientesDeDescargaDrizzle(),
      inventarios: new LecturasDeInventariosDrizzle(),
    },
    new AutorizacionesDeVenta(new AutorizacionesDeCajaDrizzle()),
  );
}

/** Raíz de composición de la vista de lo vencido. */
export function rutasDeLotesVencidos() {
  const ver = new VerLotesVencidos({
    guardia: guardiaDeFunciones(),
    preparador: preparadorDeVencidos(),
    permisosDeUsuario,
    solicitantes: new ConsultasDeSolicitantesDrizzle(),
    autorizantes: new Autorizantes({
      accesos: new ConsultasDeAccesosACajasDrizzle(),
      autorizantes: new ConsultasDeAutorizantesDrizzle(),
      permisosDeUsuario,
    }),
  });
  return rutasLotesVencidos(new LotesVencidosControlador({ ver }));
}
