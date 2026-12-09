import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { MedioDePagoDto, SolicitudDeMedioDePago } from '../aplicacion/dto/medio-de-pago.dto.js';
import { columnasDeMediosDePago } from '../http/medios-de-pago.columnas.js';
import { esquemaMedioDePago } from '../http/medios-de-pago.esquemas-http.js';
import { ActualizarMedioDePago } from '../aplicacion/casos-uso/medios-de-pago/actualizar-medio-de-pago.js';
import { CrearMedioDePago } from '../aplicacion/casos-uso/medios-de-pago/crear-medio-de-pago.js';
import { EliminarMedioDePago } from '../aplicacion/casos-uso/medios-de-pago/eliminar-medio-de-pago.js';
import { ListarMediosDePago } from '../aplicacion/casos-uso/medios-de-pago/listar-medios-de-pago.js';
import { ObtenerMedioDePago } from '../aplicacion/casos-uso/medios-de-pago/obtener-medio-de-pago.js';
import { MediosDePagoControlador } from '../http/medios-de-pago.controlador.js';
import { rutasMediosDePago } from '../http/medios-de-pago.rutas.js';
import { ConsultasMediosDePagoDrizzle } from '../infraestructura/persistencia/consultas-medios-de-pago.drizzle.js';
import { RepositorioMediosDePagoDrizzle } from '../infraestructura/persistencia/repositorio-medios-de-pago.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

const dependenciasDeMediosDePago = () => ({
  guardia: guardiaDeFunciones(),
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioMediosDePagoDrizzle(),
  consultas: new ConsultasMediosDePagoDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeMediosDePago>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarMediosDePago(dependencias),
  obtener: new ObtenerMedioDePago(dependencias),
  crear: new CrearMedioDePago(dependencias),
  actualizar: new ActualizarMedioDePago(dependencias),
  eliminar: new EliminarMedioDePago(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeMediosDePago(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<MedioDePagoDto, SolicitudDeMedioDePago>({
    nombre: 'Medios de pago',
    columnas: columnasDeMediosDePago(),
    validar: validadorDeZod(esquemaMedioDePago),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los medios de pago: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeMediosDePago() {
  const dependencias = dependenciasDeMediosDePago();
  const casos = casosDeUso(dependencias);
  return rutasMediosDePago(new MediosDePagoControlador(casos), intercambioDeMediosDePago(casos, dependencias));
}
