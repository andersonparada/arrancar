import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { CrearDescuento, DescuentoCreado } from '../aplicacion/casos-uso/descuentos/crear-descuento.js';
import {
  type DescuentoParaExcel,
  type ListarDescuentosParaExcel,
} from '../aplicacion/casos-uso/descuentos/listar-descuentos-para-excel.js';
import type { SolicitudDeDescuento } from '../aplicacion/dto/descuento.dto.js';
import {
  columnasDeDescuentos,
  columnasDeDescuentosSoloAlExportar,
  NOTAS_DE_DESCUENTOS,
} from '../http/descuentos.columnas.js';
import { esquemaDescuentoEnExcel } from '../http/descuentos.esquemas-http.js';
import { ConsultasDeTercerosParaExcel } from '../infraestructura/persistencia/consultas-de-terceros-para-excel.drizzle.js';
import { ConsultasDeTrabajadoresParaExcel } from '../infraestructura/persistencia/consultas-de-trabajadores-para-excel.drizzle.js';

/** Las rutas del Excel piden ver montos y ver embargos, así que aquí se escriben ambos. */
const CON_TODO = { verMontos: true, verEmbargos: true, pagarAnticipos: false, condonarAnticipos: false };

/** La columna en que se muestra cada aviso de una fila; los demás van en «Empieza el». */
const CAMPO_DEL_AVISO: Partial<Record<string, string>> = {
  documento_repetido: 'constanciaNumero',
  cuadrar_con_la_apertura: 'fechaDeEntregaAnterior',
};

/**
 * Exportar e importar descuentos en Excel: cada fila importada pasa por las mismas reglas que el formulario (el concepto es
 * el de sistema de la clase). Los anticipos se registran y pagan desde su pantalla: aquí solo se cargan los saldos ya entregados.
 */
export function intercambioDeDescuentos(casos: { listar: ListarDescuentosParaExcel; crear: CrearDescuento }) {
  return crearIntercambio<DescuentoParaExcel, SolicitudDeDescuento>({
    nombre: 'Descuentos',
    columnas: columnasDeDescuentos({
      personas: opcionesDe(new ConsultasDeTrabajadoresParaExcel(), 'nombre', 'codigo'),
      terceros: opcionesDe(new ConsultasDeTercerosParaExcel(), 'nombre'),
    }),
    columnasSoloAlExportar: columnasDeDescuentosSoloAlExportar,
    notasDeInstrucciones: NOTAS_DE_DESCUENTOS,
    validar: validadorDeZod(esquemaDescuentoEnExcel),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, { solicitud, vista: CON_TODO }),
    avisarDeFila: (_solicitud, creado) =>
      ((creado as DescuentoCreado).advertencias ?? []).map(({ codigo, detalle }) => ({
        campo: CAMPO_DEL_AVISO[codigo] ?? 'fechaDeInicio',
        mensaje: detalle,
      })),
  });
}
