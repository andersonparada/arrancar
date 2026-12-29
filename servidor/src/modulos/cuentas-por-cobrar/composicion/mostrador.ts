import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ListarCajas } from '../aplicacion/casos-uso/cajas/listar-cajas.js';
import { ListarFormas } from '../aplicacion/casos-uso/formas/listar-formas.js';
import { ListarFormasParaCertificar } from '../aplicacion/casos-uso/formas-con-certificador/listar-formas-para-certificar.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { FormasConCertificadorDrizzle } from '../infraestructura/persistencia/formas-con-certificador.drizzle.js';
import { ListarMediosDePago } from '../aplicacion/casos-uso/medios-de-pago/listar-medios-de-pago.js';
import { ListarProductos } from '../aplicacion/casos-uso/productos/listar-productos.js';
import { ListarTurnos } from '../aplicacion/casos-uso/turnos/listar-turnos.js';
import { ObtenerDatosDelMostrador } from '../aplicacion/casos-uso/ventas/obtener-datos-del-mostrador.js';
import { ObtenerMenuDelMostrador } from '../aplicacion/casos-uso/ventas/obtener-menu-del-mostrador.js';
import { MostradorControlador } from '../http/mostrador.controlador.js';
import { rutasMostrador } from '../http/mostrador.rutas.js';
import { ConsultasDeCajasDrizzle } from '../infraestructura/persistencia/consultas-de-cajas.drizzle.js';
import { ConsultasDeTurnosDrizzle } from '../infraestructura/persistencia/consultas-de-turnos.drizzle.js';
import { ConsultasFormasDrizzle } from '../infraestructura/persistencia/consultas-formas.drizzle.js';
import { ConsultasMediosDePagoDrizzle } from '../infraestructura/persistencia/consultas-medios-de-pago.drizzle.js';
import { ConsultasProductosDrizzle } from '../infraestructura/persistencia/consultas-productos.drizzle.js';
import { ConsultasParaVenderDrizzle } from '../infraestructura/persistencia/consultas-para-vender.drizzle.js';
import { LocalidadesParaVenderDrizzle } from '../infraestructura/persistencia/localidades-para-vender.drizzle.js';
import { MenusDrizzle } from '../infraestructura/persistencia/menus.drizzle.js';
import { RepositorioMediosDePagoDrizzle } from '../infraestructura/persistencia/repositorio-medios-de-pago.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';
import { ObtenerOpcionesDelMostrador } from '../aplicacion/casos-uso/ventas/obtener-opciones-del-mostrador.js';
import { ProduccionEnMediador } from '../infraestructura/produccion-en-mediador.js';

const formasParaCertificar = (guardia: ReturnType<typeof guardiaDeFunciones>) =>
  new ListarFormasParaCertificar({
    guardia,
    repositorio: new FormasConCertificadorDrizzle(),
    modulos: new ModulosDeLaCertificacionEnRegistro(),
  });

const mediosDePago = (guardia: ReturnType<typeof guardiaDeFunciones>) =>
  new ListarMediosDePago({
    guardia,
    consultas: new ConsultasMediosDePagoDrizzle(),
    repositorio: new RepositorioMediosDePagoDrizzle(),
  });

/** Raíz de composición de lo que el mostrador lee con solo `ventas.crear`. */
export function rutasDelMostrador() {
  const guardia = guardiaDeFunciones();
  const { reloj } = dependenciasCompartidas();
  return rutasMostrador(
    new MostradorControlador({
      cajas: new ListarCajas({ guardia, consultas: new ConsultasDeCajasDrizzle() }),
      turnos: new ListarTurnos({ guardia, consultas: new ConsultasDeTurnosDrizzle() }),
      formas: new ListarFormas({ guardia, consultas: new ConsultasFormasDrizzle() }),
      productos: new ListarProductos({ guardia, consultas: new ConsultasProductosDrizzle() }),
      medios: mediosDePago(guardia),
      datos: new ObtenerDatosDelMostrador({
        guardia,
        paraVender: new ConsultasParaVenderDrizzle(),
        localidades: new LocalidadesParaVenderDrizzle(),
        reloj,
      }),
      formasConCertificador: formasParaCertificar(guardia),
      opciones: new ObtenerOpcionesDelMostrador({ guardia, produccion: new ProduccionEnMediador(), reloj }),
      menu: new ObtenerMenuDelMostrador({ guardia, consultas: new MenusDrizzle(), reloj }),
    }),
  );
}
