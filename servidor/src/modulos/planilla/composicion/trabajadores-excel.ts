import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { AltaRapidaDeTrabajadores } from '../aplicacion/casos-uso/alta-rapida/alta-rapida-de-trabajadores.js';
import {
  ListarTrabajadoresParaExcel,
  type TrabajadorParaExcel,
} from '../aplicacion/casos-uso/trabajadores/listar-trabajadores-para-excel.js';
import { esquemaTrabajadorEnExcel, type TrabajadorEnExcel } from '../http/trabajadores-excel.esquemas-http.js';
import {
  columnasDeTrabajadores,
  columnasDeTrabajadoresSoloAlExportar,
  type OpcionesDelExcelDeTrabajadores,
} from '../http/trabajadores.columnas.js';
import { ConsultasGruposDePagoDrizzle } from '../infraestructura/persistencia/consultas-grupos-de-pago.drizzle.js';
import { ConsultasLocalidadesParaExcel } from '../infraestructura/persistencia/consultas-localidades-para-excel.drizzle.js';
import { ConsultasPuestosDrizzle } from '../infraestructura/persistencia/consultas-puestos.drizzle.js';
import type { DependenciasDeTrabajadores } from '../aplicacion/casos-uso/trabajadores/dependencias-de-trabajadores.js';

const SIN_MONTOS = { verMontos: false, verCuenta: false };

/** Una fila del Excel: el nombre completo va en «Nombres»; el DPI nunca sale. */
const filaParaExportar = (trabajador: TrabajadorParaExcel) => ({
  ...trabajador,
  nombres: trabajador.nombre,
  banco: trabajador.cuenta?.banco ?? null,
  cuentaEnmascarada: trabajador.cuenta?.numeroDeCuenta ?? null,
});

function opcionesDelExcel(): OpcionesDelExcelDeTrabajadores {
  return {
    puestos: opcionesDe(new ConsultasPuestosDrizzle(), 'nombre'),
    grupos: opcionesDe(new ConsultasGruposDePagoDrizzle(), 'nombre', 'codigo'),
    localidades: opcionesDe(new ConsultasLocalidadesParaExcel(), 'nombre', 'codigo'),
  };
}

/** Cada fila importada es un lote de una persona del alta rápida; la fecha de nacimiento ya viene (P-24). */
const altaDeUnaFila = (altaRapida: AltaRapidaDeTrabajadores) => (operador: Operador, solicitud: TrabajadorEnExcel) => {
  const { tipoDeContrato, fechaDeInicio, ...resto } = solicitud;
  const { puestoId, grupoDePagoId, localidadId, ...conLoDelContrato } = resto;
  const { descripcionDelHecho, fechaDeFinEstimada, fechaDeCelebracion, ...conLaAntiguedad } = conLoDelContrato;
  const { antiguedadDesde, motivoDeLaAntiguedad, ...persona } = conLaAntiguedad;
  const antiguedad = { antiguedadDesde, motivoDeLaAntiguedad, fechaDeCelebracion };
  const lote = { localidadId, puestoId, grupoDePagoId, fechaDeInicio, fechaDeFinEstimada, descripcionDelHecho };
  const personas = [{ ...persona, declaraMayoriaDeEdad: false }];
  return altaRapida.ejecutar(
    operador,
    { ...lote, ...antiguedad, ...(tipoDeContrato ? { tipoDeContrato } : {}), personas },
    SIN_MONTOS,
  );
};

/**
 * Exportar e importar trabajadores en Excel (S9). Cada fila importada pasa por el alta rápida (con DPI reutiliza a la
 * persona de Terceros; sin DPI o nueva, la crea) y copia los montos del puesto; la cuenta sale enmascarada.
 */
export function intercambioDeTrabajadores(
  casos: { altaRapida: AltaRapidaDeTrabajadores },
  dependencias: DependenciasDeTrabajadores,
) {
  const opciones = opcionesDelExcel();
  const listar = new ListarTrabajadoresParaExcel({ ...dependencias, nombres: opciones });
  return crearIntercambio<ReturnType<typeof filaParaExportar>, TrabajadorEnExcel>({
    nombre: 'Trabajadores',
    columnas: columnasDeTrabajadores(opciones),
    columnasSoloAlExportar: columnasDeTrabajadoresSoloAlExportar,
    validar: validadorDeZod(esquemaTrabajadorEnExcel),
    listar: async (operador) => (await listar.ejecutar(operador)).map(filaParaExportar),
    crear: altaDeUnaFila(casos.altaRapida),
  });
}
