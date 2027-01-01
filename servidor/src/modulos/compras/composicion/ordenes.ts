import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AnularOrden } from '../aplicacion/casos-uso/ordenes/anular-orden.js';
import { CerrarLinea } from '../aplicacion/casos-uso/ordenes/cerrar-linea.js';
import { CerrarOrden } from '../aplicacion/casos-uso/ordenes/cerrar-orden.js';
import {
  ListarOrdenes,
  ListarVersionesDeOrden,
  ObtenerOrden,
} from '../aplicacion/casos-uso/ordenes/consultar-ordenes.js';
import { CorregirOrden } from '../aplicacion/casos-uso/ordenes/corregir-orden.js';
import { CrearOrden } from '../aplicacion/casos-uso/ordenes/crear-orden.js';
import type { DependenciasDeEnvio } from '../aplicacion/casos-uso/ordenes/dependencias.js';
import { EliminarOrden } from '../aplicacion/casos-uso/ordenes/eliminar-orden.js';
import { EnviarOrden } from '../aplicacion/casos-uso/ordenes/enviar-orden.js';
import { ProtegerLoFacturado } from '../aplicacion/casos-uso/facturas/proteger-lo-facturado.js';
import { VecinosDeLaFacturaEnMediador } from '../infraestructura/facturas-en-mediador.js';
import { RepositorioDeFacturasDrizzle } from '../infraestructura/persistencia/repositorio-de-facturas.drizzle.js';
import { OrdenesControlador } from '../http/ordenes.controlador.js';
import { rutasOrdenes } from '../http/ordenes.rutas.js';
import { CatalogoDeComprasDrizzle } from '../infraestructura/persistencia/catalogo-de-compras.drizzle.js';
import { ConsultasOrdenesDrizzle } from '../infraestructura/persistencia/consultas-ordenes.drizzle.js';
import { RepositorioOrdenesDrizzle } from '../infraestructura/persistencia/repositorio-ordenes.drizzle.js';
import { DatosParaEstimarEnMediador, MonedasDeLaOrdenEnMediador } from '../infraestructura/vecinos-en-mediador.js';

export function dependenciasDeOrdenes(): DependenciasDeEnvio {
  const { unidadDeTrabajo, auditoria, correlativos, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    correlativos,
    reloj,
    ahora: () => new Date(),
    repositorio: new RepositorioOrdenesDrizzle(),
    consultas: new ConsultasOrdenesDrizzle(),
    catalogo: new CatalogoDeComprasDrizzle(),
    estimacion: new DatosParaEstimarEnMediador(),
    monedas: new MonedasDeLaOrdenEnMediador(),
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
  };
}

export function proteccionDeLoFacturado(): ProtegerLoFacturado {
  return new ProtegerLoFacturado(new RepositorioDeFacturasDrizzle(), new VecinosDeLaFacturaEnMediador());
}

/** Raíz de composición de las órdenes: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeOrdenes() {
  const dependencias = {
    ...dependenciasDeOrdenes(),
    bandeja: dependenciasCompartidas().bandeja,
    loFacturado: proteccionDeLoFacturado(),
  };
  return rutasOrdenes(
    new OrdenesControlador({
      listar: new ListarOrdenes(dependencias),
      obtener: new ObtenerOrden(dependencias),
      versiones: new ListarVersionesDeOrden(dependencias),
      crear: new CrearOrden(dependencias),
      corregir: new CorregirOrden(dependencias),
      enviar: new EnviarOrden(dependencias),
      cerrar: new CerrarOrden(dependencias),
      anular: new AnularOrden(dependencias),
      cerrarLinea: new CerrarLinea(dependencias),
      eliminar: new EliminarOrden(dependencias),
    }),
  );
}
