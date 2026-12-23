import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esJornadaAntigua } from '../../../dominio/cuadrillas/jornada-antigua.js';
import type { PersonaDelDia } from '../../../dominio/dias-de-cuadrilla/persona-del-dia.js';
import type { AvisoDelDia } from '../../dto/dia-de-cuadrilla.dto.js';
import type { PlanillaDeLaFecha } from '../../puertos/puertos-de-cuadrillas.js';
import type { CondicionDelDia } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';

export interface DatosDeLosAvisos {
  personas: PersonaDelDia[];
  condiciones: Map<string, CondicionDelDia>;
  planillas: PlanillaDeLaFecha[];
  grupoDelDia: string;
  fecha: string;
}

function dePlanillas(planillas: PlanillaDeLaFecha[]): AvisoDelDia[] {
  const estados = new Set(planillas.map(({ estado }) => estado));
  const avisos: AvisoDelDia[] = [];
  if (estados.has('calculada')) {
    const mensaje = 'La planilla de esa fecha ya está calculada: avise a la oficina para que la calcule de nuevo.';
    avisos.push({ codigo: 'planilla_por_recalcular', mensaje });
  }
  if (estados.has('aprobada') || estados.has('pagada')) {
    const mensaje = 'Esto se pagará aparte, en otra planilla: la de esa fecha ya está cerrada.';
    avisos.push({ codigo: 'se_pagara_aparte', mensaje });
  }
  return avisos;
}

async function deAtraso(
  { reloj, politicas }: DependenciasDeDias,
  operador: Operador,
  fecha: string,
): Promise<AvisoDelDia[]> {
  const hoy = await reloj.hoy(operador);
  if (!esJornadaAntigua(fecha, hoy, await politicas.diasParaAvisarJornadaAntigua(operador))) return [];
  const dias = Math.round((Date.parse(hoy) - Date.parse(fecha)) / 86_400_000);
  return [{ codigo: 'dia_atrasado', mensaje: `Está anotando un día de hace ${dias} días.` }];
}

async function deTareas(
  { consultas }: DependenciasDeDias,
  { personas, fecha }: DatosDeLosAvisos,
): Promise<AvisoDelDia[]> {
  const presentes = personas.filter(({ situacion }) => situacion === 'presente');
  const aMano = await consultas.unidadesAMano(
    presentes.map(({ trabajadorId }) => trabajadorId),
    fecha,
  );
  return presentes.flatMap(({ trabajadorId, nombre }) => {
    const cantidad = aMano.get(trabajadorId);
    const mensaje = `La oficina ya le anotó ${Number(cantidad)} unidades a ${nombre} ese día. Revise que no sean las mismas.`;
    return cantidad ? [{ codigo: 'tareas_en_novedades', mensaje }] : [];
  });
}

/** Lo que conviene saber y no detiene el guardado (§9.3). */
export async function avisosDelDia(
  dependencias: DependenciasDeDias,
  operador: Operador,
  datos: DatosDeLosAvisos,
): Promise<AvisoDelDia[]> {
  const deOtroGrupo = datos.personas
    .filter(({ trabajadorId }) => datos.condiciones.get(trabajadorId)!.grupoDePagoId !== datos.grupoDelDia)
    .map(({ nombre }) => ({ codigo: 'de_otro_grupo', mensaje: `${nombre} cobra con otro grupo de pago.` }));
  return [
    ...deOtroGrupo,
    ...dePlanillas(datos.planillas),
    ...(await deAtraso(dependencias, operador, datos.fecha)),
    ...(await deTareas(dependencias, datos)),
  ];
}
