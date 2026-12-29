import { avisosDeComision } from './avisos-de-comision.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { novedadesFueraDeLaRelacion } from './dias.js';
import { numeroDeTexto } from './dinero.js';
import { esMenor, fraccion, sumar, type Fraccion } from './fraccion.js';
import { avisosDeEmbargos } from './avisos-de-embargos.js';
import { avisosDelDescansoPendiente } from './avisos-del-descanso-pendiente.js';
import { especieSobreElTope, estaBajoElMinimo, fijoBajoElMinimo } from './minimo.js';
import { sinMontoTotal } from './descuentos-programados.js';
import { hayPermisoSinTarifa } from './permisos-con-goce.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';
import { hayDiasDeOtraSemana } from './semanas-de-otro-grupo.js';
import { haySemanaEntrePeriodos } from './septimo.js';
import { suspensionesSinCobertura } from './suspension.js';

const aviso = (codigo: string, detalle: string | null = null): AvisoDeRecibo => ({ codigo, detalle });

/** Lo que el recibo avisa del IGSS: persona sin afiliar, afiliación sin número y estado de la inscripción de la empresa. */
export function avisosDelIgss(contexto: ContextoDeCalculo): AvisoDeRecibo[] {
  const { trabajador, empresa } = contexto.entrada;
  const avisos: AvisoDeRecibo[] = [];
  if (!trabajador.afiliadoIgss) avisos.push(aviso('sin_igss'));
  if (trabajador.afiliadoIgss && trabajador.numeroDeAfiliacion === null) avisos.push(aviso('afiliado_sin_numero'));
  if (empresa.estadoDeInscripcion === 'no_inscrita') avisos.push(aviso('empresa_no_inscrita_en_igss'));
  if (empresa.estadoDeInscripcion === 'en_tramite') avisos.push(aviso('inscripcion_en_tramite'));
  return avisos;
}

/**
 * Aguinaldo o Bono 14 pagados como monto fijo de la condición: un inspector o un juez los trata como salario, la prestación
 * se vuelve a deber en su fecha y la base de las cuotas sube (Decreto 76-78 art. 2, Decreto 42-92 art. 3; Constitución
 * art. 106). Se avisa para que la empresa lo corrija antes de liquidar (§26.6).
 */
function avisosDeLaPrestacionMensualizada(lineas: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const mensualizada = lineas.some(
    ({ naturaleza, origen }) => (naturaleza === 'aguinaldo' || naturaleza === 'bono_14') && origen === 'condicion',
  );
  return mensualizada ? [aviso('prestacion_mensualizada_riesgo_salarial')] : [];
}

/** Control de P-15: los días pagados sin DPI en el año pasan del plazo de la empresa (control interno, no plazo legal). */
export function excedeLosDiasSinDpi(contexto: ContextoDeCalculo, diasPagados: Fraccion): boolean {
  const { trabajador, configuracion } = contexto.entrada;
  if (!trabajador.sinDocumento) return false;
  const total = sumar(numeroDeTexto(trabajador.diasSinDocumentoPrevios), diasPagados);
  return esMenor(fraccion(configuracion.diasSinDpiPorAnio), total);
}

/** El séptimo de una semana que cruza períodos solo se avisa con jornaleros en grupos quincenales o mensuales (D22-7). */
function haySeptimoEntrePeriodos(contexto: ContextoDeCalculo, dias: readonly DiasDelTramo[]): boolean {
  const { periodicidad } = contexto.entrada;
  const delMes = periodicidad === 'mensual' || periodicidad === 'quincenal';
  return delMes && dias.some((tramo) => tramo.esJornalero) && haySemanaEntrePeriodos(contexto);
}

/** Un vale del período que no cupo en la planilla de su período: el excedente se cobra en las siguientes (§37.5 c). */
function avisosDeVales({ entrada }: ContextoDeCalculo, lineas: readonly LineaCalculada[]): AvisoDeRecibo[] {
  const { desde, hasta } = entrada.periodo;
  const vales = entrada.descuentos.filter(
    ({ forma, fechaDeInicio }) => forma === 'vale_del_periodo' && fechaDeInicio >= desde && fechaDeInicio <= hasta,
  );
  const excede = lineas.some(
    ({ descuentoProgramadoId, pendienteNoDescontado }) =>
      pendienteNoDescontado > 0 && vales.some(({ id }) => id === descuentoProgramadoId),
  );
  return excede ? [aviso('vale_excede_devengado')] : [];
}

/** Los avisos de los descuentos programados: los de embargos y la deuda sin monto total que no se descontó (§31.6 2). */
function avisosDeDescuentos(
  contexto: ContextoDeCalculo,
  datos: { dias: readonly DiasDelTramo[]; lineas: readonly LineaCalculada[] },
): AvisoDeRecibo[] {
  const sinMonto = sinMontoTotal(contexto).length > 0 ? [aviso('deuda_sin_monto_total')] : [];
  return [...sinMonto, ...avisosDeVales(contexto, datos.lineas), ...avisosDeEmbargos(contexto, datos)];
}

/** Lo que se avisa al comparar con el mínimo: que no se pudo, que queda bajo o que los alimentos pasan del tope. */
function avisosDelMinimo(
  contexto: ContextoDeCalculo,
  { dias, lineas }: { dias: readonly DiasDelTramo[]; lineas: readonly LineaCalculada[] },
): AvisoDeRecibo[] {
  const avisos: AvisoDeRecibo[] = [];
  if (contexto.entrada.localidadSinDepartamento) avisos.push(aviso('localidad_sin_departamento'));
  else if (estaBajoElMinimo(contexto, dias, lineas)) avisos.push(aviso('salario_bajo_el_minimo'));
  else if (fijoBajoElMinimo(contexto, dias, lineas)) avisos.push(aviso('sueldo_bajo_el_minimo_sin_comision'));
  if (especieSobreElTope(contexto, dias, lineas)) avisos.push(aviso('especie_sobre_el_tope'));
  return avisos;
}

/**
 * Los avisos del recibo (§3.9, paso 11): no bloquean y no llevan cifras. Los de la ficha de la persona (datos
 * incompletos, permiso de trabajo, menor con jornada completa) y los del puesto (plazo de pago) los suma `CalcularPlanilla`.
 */
export function avisosDelRecibo(
  contexto: ContextoDeCalculo,
  datos: { dias: readonly DiasDelTramo[]; lineas: readonly LineaCalculada[]; diasPagados: Fraccion },
): AvisoDeRecibo[] {
  const { dias, lineas, diasPagados } = datos;
  const avisos = [...avisosDelIgss(contexto), ...avisosDeLaPrestacionMensualizada(lineas)];
  avisos.push(...avisosDelMinimo(contexto, { dias, lineas }));
  avisos.push(...avisosDelDescansoPendiente(contexto, lineas), ...avisosDeComision(contexto, lineas));
  if (hayPermisoSinTarifa(dias)) avisos.push(aviso('permiso_con_goce_sin_tarifa'));
  if (haySeptimoEntrePeriodos(contexto, dias)) avisos.push(aviso('septimo_entre_periodos'));
  if (hayDiasDeOtraSemana(contexto) && dias.some((tramo) => tramo.esJornalero)) {
    avisos.push(aviso('septimo_de_grupo_con_otra_semana'));
  }
  if (suspensionesSinCobertura(contexto).length > 0) avisos.push(aviso('suspension_sin_cobertura_igss'));
  if (excedeLosDiasSinDpi(contexto, diasPagados)) avisos.push(aviso('dias_sin_dpi_excedidos'));
  avisos.push(...avisosDeDescuentos(contexto, { dias, lineas }));
  for (const novedad of novedadesFueraDeLaRelacion(contexto))
    avisos.push(aviso('novedad_fuera_de_la_relacion', novedad.fecha));
  return avisos;
}
