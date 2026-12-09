import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { GuardarDatosDeInsumo } from '../aplicacion/casos-uso/datos-de-insumos/guardar-datos-de-insumo.js';
import { ListarDatosDeInsumos } from '../aplicacion/casos-uso/datos-de-insumos/listar-datos-de-insumos.js';
import type { DatosDeInsumoDto } from '../aplicacion/dto/datos-de-insumo.dto.js';
import type { DatosDeInsumo } from '../dominio/datos-de-insumo.js';
import { columnasDeDatosDeInsumos } from '../http/datos-de-insumos.columnas.js';
import { DatosDeInsumosControlador } from '../http/datos-de-insumos.controlador.js';
import { esquemaDatosDeInsumoConArticulo } from '../http/datos-de-insumos.esquemas-http.js';
import { rutasDatosDeInsumos } from '../http/datos-de-insumos.rutas.js';
import { ConsultasDeDatosDeInsumosDrizzle } from '../infraestructura/persistencia/consultas-de-datos-de-insumos.drizzle.js';
import { opcionesDeArticulos } from '../infraestructura/persistencia/opciones-de-articulos.drizzle.js';
import { RepositorioDatosDeInsumosDrizzle } from '../infraestructura/persistencia/repositorio-datos-de-insumos.drizzle.js';

const dependenciasDeDatosDeInsumos = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioDatosDeInsumosDrizzle(),
  consultas: new ConsultasDeDatosDeInsumosDrizzle(),
});

/** Raíz de composición de los datos de insumos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeDatosDeInsumos() {
  const dependencias = dependenciasDeDatosDeInsumos();
  const casos = { listar: new ListarDatosDeInsumos(dependencias), guardar: new GuardarDatosDeInsumo(dependencias) };
  const intercambio = crearIntercambio<DatosDeInsumoDto, DatosDeInsumo>({
    nombre: 'Datos de insumos',
    columnas: columnasDeDatosDeInsumos(opcionesDeArticulos),
    validar: validadorDeZod(esquemaDatosDeInsumoConArticulo),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.guardar.ejecutar(operador, solicitud),
  });
  return rutasDatosDeInsumos(new DatosDeInsumosControlador(casos), intercambio);
}
