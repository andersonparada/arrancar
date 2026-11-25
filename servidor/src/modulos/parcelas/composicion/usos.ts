import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { AbrirUso } from '../aplicacion/casos-uso/usos/abrir-uso.js';
import { AbrirUsoDeExcel } from '../aplicacion/casos-uso/usos/abrir-uso-de-excel.js';
import { CerrarUso } from '../aplicacion/casos-uso/usos/cerrar-uso.js';
import { EliminarUso } from '../aplicacion/casos-uso/usos/eliminar-uso.js';
import type { DependenciasDeParcelas } from '../aplicacion/casos-uso/parcelas/dependencias-de-parcelas.js';
import type { FilaDeUsoEnExcel, SolicitudDeUsoEnExcel } from '../aplicacion/usos-en-excel.js';
import { columnasDeUsos } from '../http/usos.columnas.js';
import { UsosControlador } from '../http/usos.controlador.js';
import { esquemaUsoEnExcel } from '../http/usos.esquemas-http.js';
import { rutasUsos } from '../http/usos.rutas.js';

/** Solo se importa (usos históricos): cada fila pasa por el mismo caso de uso que el formulario. */
function intercambioDeUsos(abrir: AbrirUso, dependencias: DependenciasDeParcelas) {
  const abrirDeExcel = new AbrirUsoDeExcel(dependencias, abrir);
  return crearIntercambio<FilaDeUsoEnExcel, SolicitudDeUsoEnExcel>({
    nombre: 'Usos de parcelas',
    columnas: columnasDeUsos,
    validar: validadorDeZod(esquemaUsoEnExcel),
    listar: async () => [],
    crear: (operador, solicitud) => abrirDeExcel.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los usos de las parcelas. */
export function rutasDeUsos(dependencias: DependenciasDeParcelas) {
  const abrir = new AbrirUso(dependencias);
  const controlador = new UsosControlador({
    abrir,
    cerrar: new CerrarUso(dependencias),
    eliminar: new EliminarUso(dependencias),
  });
  return rutasUsos(controlador, intercambioDeUsos(abrir, dependencias));
}
