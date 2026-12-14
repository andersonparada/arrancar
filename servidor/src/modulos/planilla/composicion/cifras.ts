import type { ZodType } from 'zod';
import { bd } from '../../core/base-datos/conexion.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AgregarAsuetoLaboral } from '../aplicacion/casos-uso/agregar-asueto-laboral.js';
import { AgregarCircunscripcion } from '../aplicacion/casos-uso/agregar-circunscripcion.js';
import { AgregarEscalonDeSuspension } from '../aplicacion/casos-uso/agregar-escalon-de-suspension.js';
import { AgregarParametroLegal } from '../aplicacion/casos-uso/agregar-parametro-legal.js';
import { AgregarSalarioMinimo } from '../aplicacion/casos-uso/agregar-salario-minimo.js';
import { ListarAsuetosDelAnio } from '../aplicacion/casos-uso/listar-asuetos-del-anio.js';
import {
  ListarCifrasVigentes,
  ListarConjuntoVigente,
  ListarHistorialDeCifras,
} from '../aplicacion/casos-uso/listar-cifras.js';
import { CalendarioLaboralDePlanilla } from '../aplicacion/calendario-laboral-de-planilla.js';
import { LectorDeCifras } from '../aplicacion/lector-de-cifras.js';
import type { RepositorioDeVigencias } from '../aplicacion/puertos/repositorio-de-vigencias.js';
import type { ConVigencia } from '../dominio/vigencia.js';
import { CalendarioControlador } from '../http/calendario.controlador.js';
import { ControladorDeCifra, type CasosDeUsoDeCifra } from '../http/cifras.controlador.js';
import {
  esquemaNuevaCircunscripcion,
  esquemaNuevoAsuetoLaboral,
  esquemaNuevoEscalon,
  esquemaNuevoParametro,
  esquemaNuevoSalarioMinimo,
} from '../http/cifras.esquemas-http.js';
import { cifraEnRutas, rutasDeCifras } from '../http/cifras.rutas.js';
import { AsuetosLaboralesDrizzle } from '../infraestructura/persistencia/asuetos-laborales.drizzle.js';
import { BitacoraDeCifrasDrizzle } from '../infraestructura/persistencia/bitacora-de-cifras.drizzle.js';
import { CircunscripcionesDrizzle } from '../infraestructura/persistencia/circunscripciones.drizzle.js';
import { EscalaDeSuspensionDrizzle } from '../infraestructura/persistencia/escala-de-suspension.drizzle.js';
import { ParametrosLegalesDrizzle } from '../infraestructura/persistencia/parametros-legales.drizzle.js';
import { SalariosMinimosDrizzle } from '../infraestructura/persistencia/salarios-minimos.drizzle.js';

const parametros = new ParametrosLegalesDrizzle(bd);
const salarios = new SalariosMinimosDrizzle(bd);
const circunscripciones = new CircunscripcionesDrizzle(bd);
const escala = new EscalaDeSuspensionDrizzle(bd);
const asuetos = new AsuetosLaboralesDrizzle(bd);

/** Lo que Planilla lee de la ley, por fecha y versión; lo usarán el cálculo de la planilla y las avisos. */
export const lectorDeCifras = new LectorDeCifras({ parametros, salarios, circunscripciones, escala });

/** Los asuetos del Código de Trabajo que paga la planilla: lo del core con lo que una ley agregó o quitó. */
export const calendarioLaboralDePlanilla = new CalendarioLaboralDePlanilla(asuetos);

type Agregar<Fila, Nueva> = { ejecutar(operador: Operador, nueva: Nueva): Promise<Fila> };

/** Lo que define las rutas de una tabla: dónde, qué cuerpo acepta, cómo se lee y cómo se agrega. */
interface TablaDeCifras<Fila, Nueva> {
  ruta: string;
  esquemaDelCuerpo: ZodType;
  listar: (fecha: string | undefined) => Promise<Fila[]>;
  agregar: Agregar<Fila, Nueva>;
}

function tabla<Fila, Nueva>({ ruta, esquemaDelCuerpo, listar, agregar }: TablaDeCifras<Fila, Nueva>) {
  const casos: CasosDeUsoDeCifra<Fila, Nueva> = {
    listar,
    agregar: (operador, nueva) => agregar.ejecutar(operador, nueva),
  };
  return cifraEnRutas(ruta, esquemaDelCuerpo, new ControladorDeCifra(casos));
}

function listarVigentes<F extends ConVigencia & { id: string }>(
  repositorio: RepositorioDeVigencias<F>,
  llaveDe: (fila: F) => string,
  comoConjunto = false,
) {
  const vigentes = comoConjunto
    ? new ListarConjuntoVigente(repositorio, llaveDe)
    : new ListarCifrasVigentes(repositorio, llaveDe);
  const historial = new ListarHistorialDeCifras(repositorio);
  return (fecha: string | undefined) => (fecha ? vigentes.ejecutar(fecha) : historial.ejecutar());
}

function dependenciasDe<F extends { id: string; version: number }>(repositorio: RepositorioDeVigencias<F>) {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  return { unidadDeTrabajo, repositorio, bitacora: new BitacoraDeCifrasDrizzle() };
}

const tablaDeParametros = () =>
  tabla({
    ruta: '/planilla/parametros',
    esquemaDelCuerpo: esquemaNuevoParametro,
    listar: listarVigentes(parametros, (fila) => fila.clave),
    agregar: new AgregarParametroLegal(dependenciasDe(parametros)),
  });

const tablaDeSalariosMinimos = () =>
  tabla({
    ruta: '/planilla/parametros/salarios-minimos',
    esquemaDelCuerpo: esquemaNuevoSalarioMinimo,
    listar: listarVigentes(salarios, (fila) => `${fila.actividad}/${fila.circunscripcion}`),
    agregar: new AgregarSalarioMinimo(dependenciasDe(salarios)),
  });

const tablaDeCircunscripciones = () =>
  tabla({
    ruta: '/planilla/parametros/circunscripciones',
    esquemaDelCuerpo: esquemaNuevaCircunscripcion,
    listar: listarVigentes(circunscripciones, (fila) => fila.departamentoCodigo),
    agregar: new AgregarCircunscripcion(dependenciasDe(circunscripciones)),
  });

const tablaDeLaEscala = () =>
  tabla({
    ruta: '/planilla/parametros/suspension',
    esquemaDelCuerpo: esquemaNuevoEscalon,
    listar: listarVigentes(escala, (fila) => String(fila.antiguedadMinimaMeses), true),
    agregar: new AgregarEscalonDeSuspension(dependenciasDe(escala)),
  });

const tablaDeAsuetos = () =>
  tabla({
    ruta: '/planilla/parametros/asuetos',
    esquemaDelCuerpo: esquemaNuevoAsuetoLaboral,
    listar: () => new ListarHistorialDeCifras(asuetos).ejecutar(),
    agregar: new AgregarAsuetoLaboral(dependenciasDe(asuetos)),
  });

/** Raíz de composición de las cifras de la ley: parámetros, salarios mínimos, circunscripciones, escala y asuetos. */
export function rutasDeCifrasDeLaLey() {
  const calendario = new CalendarioControlador(new ListarAsuetosDelAnio(calendarioLaboralDePlanilla));
  const tablas = [
    tablaDeParametros(),
    tablaDeSalariosMinimos(),
    tablaDeCircunscripciones(),
    tablaDeLaEscala(),
    tablaDeAsuetos(),
  ];
  return rutasDeCifras(tablas, calendario);
}
