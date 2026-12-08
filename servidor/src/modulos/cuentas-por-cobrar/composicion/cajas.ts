import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { ActualizarCaja } from '../aplicacion/casos-uso/cajas/actualizar-caja.js';
import { CrearCaja } from '../aplicacion/casos-uso/cajas/crear-caja.js';
import { EliminarCaja } from '../aplicacion/casos-uso/cajas/eliminar-caja.js';
import { ListarCajas } from '../aplicacion/casos-uso/cajas/listar-cajas.js';
import { ObtenerCaja } from '../aplicacion/casos-uso/cajas/obtener-caja.js';
import type { CajaDto, SolicitudDeCaja } from '../aplicacion/dto/caja.dto.js';
import { columnasDeCajas } from '../http/cajas.columnas.js';
import { CajasControlador } from '../http/cajas.controlador.js';
import { esquemaCaja } from '../http/cajas.esquemas-http.js';
import { rutasCajas } from '../http/cajas.rutas.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeCajasDrizzle } from '../infraestructura/persistencia/consultas-de-cajas.drizzle.js';
import {
  BodegasParaCajasDrizzle,
  LocalidadesParaCajasDrizzle,
} from '../infraestructura/persistencia/opciones-de-cajas.drizzle.js';
import { RepositorioDeCajasDrizzle } from '../infraestructura/persistencia/repositorio-de-cajas.drizzle.js';
import { RepositorioDeTurnosDrizzle } from '../infraestructura/persistencia/repositorio-de-turnos.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

const dependenciasDeCajas = () => ({
  guardia: guardiaDeFunciones(),
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioDeCajasDrizzle(),
  consultas: new ConsultasDeCajasDrizzle(),
  accesos: new ConsultasDeAccesosACajasDrizzle(),
  turnos: new RepositorioDeTurnosDrizzle(),
});

const casosDeUso = (dependencias: ReturnType<typeof dependenciasDeCajas>) => ({
  listar: new ListarCajas(dependencias),
  obtener: new ObtenerCaja(dependencias),
  crear: new CrearCaja(dependencias),
  actualizar: new ActualizarCaja(dependencias),
  eliminar: new EliminarCaja(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeCajas(casos: ReturnType<typeof casosDeUso>) {
  return crearIntercambio<CajaDto, SolicitudDeCaja>({
    nombre: 'Cajas',
    columnas: columnasDeCajas({
      localidadId: opcionesDe(new LocalidadesParaCajasDrizzle(), 'nombre'),
      bodegaId: opcionesDe(new BodegasParaCajasDrizzle(), 'nombre'),
    }),
    validar: validadorDeZod(esquemaCaja),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
    // Al importar no se asigna a quien importa: se reparten desde la ventana de accesos.
    sinAsignarAlCrear: true,
  });
}

/** Raíz de composición de las cajas: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeCajas() {
  const casos = casosDeUso(dependenciasDeCajas());
  return rutasCajas(new CajasControlador(casos), intercambioDeCajas(casos));
}
