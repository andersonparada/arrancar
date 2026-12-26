import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { diasDeLaUnidad } from '../../../dominio/calculo/calendario-de-calculo.js';
import { novedadNoSirveParaLaRevision } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import * as reglas from '../../../dominio/dias-de-cuadrilla/pago-aparte.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { tarifasDeLasLabores } from '../../../dominio/dias-de-cuadrilla/tarifas-de-las-labores.js';
import { Novedad } from '../../../dominio/novedad.js';
import { exigirConceptoDeLaClase, horasOrdinariasDelDia } from '../../../dominio/reglas-de-novedad.js';
import type { AvisoDelDia } from '../../dto/dia-de-cuadrilla.dto.js';
import type { LugarDelMinimo } from '../../puertos/puertos-de-atencion.js';
import type { DiaDeLaOficina } from './cambio-de-la-oficina.js';
import type { DependenciasDeAtencion } from './dependencias-de-dias.js';
import { crearNovedad, jornadaDeEseDia, laboresDe, type PorPagar } from './pago-de-la-revision.js';

/** Con qué se paga aparte: una novedad que ya existe, o el monto que se escribe ahora. */
export type PagoAparte = { novedadId: string } | { conceptoId: string; monto: string };

export interface PagoHecho {
  novedadId: string;
  bajoLoDeLey: boolean;
  avisos: AvisoDelDia[];
}

interface MontoQuePaga {
  novedadId: string;
  monto: string;
  fecha: string;
}

/** El mes comercial: con él se saca el jornal de un salario mensual o quincenal. */
const MES_DE_TREINTA = { comercial: true, divisorMensual: 30 };

async function exigirConcepto(
  dependencias: DependenciasDeAtencion,
  conceptoId: string,
  { nuevo }: { nuevo: boolean },
): Promise<void> {
  const concepto = await dependencias.conceptos.concepto(conceptoId);
  if (!concepto) throw new RecursoNoEncontrado('El concepto');
  if (nuevo) exigirConceptoDeLaClase('monto', concepto);
  reglas.exigirConceptoDeSalario(concepto.naturaleza);
}

/** Debe ser un monto de salario, vigente, de la persona, anotado a mano y sin usar en otra revisión. */
async function existente(
  dependencias: DependenciasDeAtencion,
  novedadId: string,
  dia: DiaDeLaOficina,
): Promise<MontoQuePaga> {
  const novedad = await dependencias.novedades.buscar(Identificador.desde(novedadId));
  const datos = novedad?.instantanea();
  const sirve =
    datos?.clase === 'monto' &&
    datos.estado === 'vigente' &&
    datos.origen === 'manual' &&
    datos.trabajadorId === dia.trabajadorId &&
    !(await dependencias.atencion.novedadYaUsada(novedadId));
  if (!sirve) throw novedadNoSirveParaLaRevision(dia.nombre);
  await exigirConcepto(dependencias, datos.conceptoId!, { nuevo: false });
  return { novedadId, monto: datos.monto!, fecha: datos.fecha };
}

async function nuevo(
  dependencias: DependenciasDeAtencion,
  operador: Operador,
  { pago, revision, dia }: PorPagar & { pago: { conceptoId: string; monto: string } },
): Promise<MontoQuePaga> {
  await exigirConcepto(dependencias, pago.conceptoId, { nuevo: true });
  const { localidadId, grupoDePagoId } = dia.condicion;
  const { fecha } = dia.leido.dia;
  const novedad = Novedad.montoDeUnaRevision(Identificador.desde(operador.empresaId), {
    trabajadorId: dia.trabajadorId,
    localidadId,
    grupoDePagoId,
    fecha,
    conceptoId: pago.conceptoId,
    monto: pago.monto,
    asistenciaDelDiaId: revision.asistenciaId,
    documentoDeOrigenId: revision.id,
  });
  return { novedadId: await crearNovedad(dependencias, novedad), monto: pago.monto, fecha };
}

/** La hora del jornal pactado; quien va por destajo no la tiene. */
export function tarifaPactada(lugar: LugarDelMinimo, jornada: number): reglas.TarifaOrdinaria[] {
  const { salarioBase, unidadDelSalario } = lugar;
  if (salarioBase === null || unidadDelSalario === null) return [];
  const centavos = aCentavos(salarioBase);
  if (unidadDelSalario === 'hora') return [{ centavos, horas: 100 }];
  return [{ centavos, horas: jornada * diasDeLaUnidad(unidadDelSalario, MES_DE_TREINTA) }];
}

/** Las horas que hay que pagar por la revisión, en centésimas, según lo guardado de la persona ese día. */
export function horasDeLaRevision({ revision, dia }: PorPagar, jornada: number): number {
  const { asistencias, renglones, revisiones } = dia.leido.detalle;
  const suya = (r: { asistenciaId: string }) => r.asistenciaId === revision.asistenciaId;
  const aCentesimas = (horas: string | null) => (horas === null ? null : aCentavos(horas));
  const asistencia = asistencias.find(({ id }) => id === revision.asistenciaId)!;
  const extrasSinRevision = reglas.extrasSinRevision({
    horasExtra: aCentesimas(asistencia.horasExtra),
    renglones: renglones.filter(suya).map((r) => ({ forma: r.forma, horas: aCentesimas(r.horas) })),
    jornada,
    enOtraRevision: revisiones.filter(suya).map((r) => aCentesimas(r.horas) ?? 0),
  });
  return reglas.horasPorPagar({
    causa: revision.causa,
    horas: aCentesimas(revision.horas),
    jornada,
    parte: Math.round(Number(asistencia.parte) * DIA_ENTERO),
    extrasSinRevision,
  });
}

/** La hora de las labores donde quedó lo que esperaba la revisión. */
function deLasLabores(porPagar: PorPagar, jornada: number) {
  const { causa, horas } = porPagar.revision;
  const esperan = causa === 'descanso_o_asueto' ? null : aCentavos(horas!);
  const horasDelDia = jornadaDeEseDia(porPagar, jornada);
  return tarifasDeLasLabores(laboresDe(porPagar), { jornada, horasDelDia, esperan });
}

/** Lo menos que toca por lo que esperaba la revisión, con el mínimo, el jornal y la labor de la persona ese día. */
async function medir(dependencias: DependenciasDeAtencion, porPagar: PorPagar, monto: string) {
  const { dia } = porPagar;
  const { fecha } = dia.leido.dia;
  const { jornada: tipo, horasSemanales } = dia.condicion;
  const jornada = horasOrdinariasDelDia(tipo, horasSemanales);
  const lugar = await dependencias.atencion.lugarDelMinimo(dia.trabajadorId, fecha);
  const diario =
    lugar &&
    (await dependencias.minimos.diario({ actividad: lugar.actividad, departamentos: [lugar.departamento], fecha }));
  // El mínimo es por jornada completa: la parcial lo gana por hora, sobre la diurna.
  const delMinimo = diario ? [{ centavos: aCentavos(diario), horas: tipo === 'parcial' ? 800 : jornada }] : [];
  const labores = deLasLabores(porPagar, jornada);
  const tarifas = [...delMinimo, ...(lugar ? tarifaPactada(lugar, jornada) : []), ...labores.tarifas];
  return {
    monto: aCentavos(monto),
    piso: reglas.pisoDeLey(horasDeLaRevision(porPagar, jornada), tarifas),
    sinMinimo: delMinimo.length === 0,
    sinPrecio: labores.sinPrecio,
  };
}

/** «Se pagó aparte»: señala el monto que ya existe o lo crea en la misma transacción, y lo mide contra la ley. */
export async function pagarAparte(
  dependencias: DependenciasDeAtencion,
  operador: Operador,
  { pago, ...porPagar }: PorPagar & { pago: PagoAparte },
): Promise<PagoHecho> {
  const hecho =
    'novedadId' in pago
      ? await existente(dependencias, pago.novedadId, porPagar.dia)
      : await nuevo(dependencias, operador, { ...porPagar, pago });
  const medido = await medir(dependencias, porPagar, hecho.monto);
  const avisos = [reglas.avisoDelPago(medido), reglas.avisoDeOtraFecha(hecho.fecha, porPagar.dia.leido.dia.fecha)];
  return {
    novedadId: hecho.novedadId,
    bajoLoDeLey: reglas.pagaMenosDeLoDeLey(medido),
    avisos: avisos.filter((aviso) => aviso !== null),
  };
}
