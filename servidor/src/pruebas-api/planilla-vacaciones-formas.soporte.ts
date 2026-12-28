/** GOCE-1b: las formas en que una condición paga lo que baja con un goce (salario y bonificación voluntaria) y los pasos con que se prueba cada una. */
import { expect } from 'vitest';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import {
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/vacaciones';
export const CALCULADA = 'goce_en_ordinaria_calculada';
export const SIN_REBAJA = 'goce_no_se_rebaja';

export interface Forma {
  nombre: string;
  tipoDePago: 'sueldo' | 'jornal' | 'mixto';
  /** El salario ordinario propio de la condición; sin él, el del puesto. */
  concepto?: Record<string, unknown>;
  cantidad?: string;
  /** La respuesta al goce sobre la ordinaria calculada y sobre la aprobada; `null` si se admite. */
  calculada: string | null;
  aprobada: string | null;
  /** Lo que la ordinaria paga por la condición con el goce registrado antes (centavos); `null` si no se registra. */
  conGoce: number | null;
}

const sinRebaja = { calculada: SIN_REBAJA, aprobada: SIN_REBAJA, conGoce: null };

export const FORMAS: Forma[] = [
  {
    nombre: 'el sueldo del tipo de pago',
    tipoDePago: 'sueldo',
    calculada: CALCULADA,
    aprobada: 'goce_en_sueldo_pagado',
    conGoce: 56_000,
  },
  {
    nombre: 'el jornal por los días anotados',
    tipoDePago: 'jornal',
    calculada: CALCULADA,
    aprobada: null,
    conGoce: 0,
  },
  {
    nombre: 'el monto fijo que se prorratea, de un mixto',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'monto_fijo', valor: '700', proporcional: true },
    calculada: CALCULADA,
    aprobada: null,
    conGoce: 30_000,
  },
  {
    nombre: 'el monto fijo que no se prorratea',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'monto_fijo', valor: '700', proporcional: false },
    calculada: CALCULADA,
    aprobada: 'goce_en_dias_pagados',
    conGoce: 40_000,
  },
  {
    nombre: 'el monto por mes',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'monto_mensual', valor: '3100' },
    calculada: CALCULADA,
    aprobada: 'goce_en_dias_pagados',
    conGoce: 40_000,
  },
  {
    nombre: 'por día con cantidad fija',
    tipoDePago: 'jornal',
    concepto: { formaDeCalculo: 'por_dia', valor: '110' },
    cantidad: '6',
    ...sinRebaja,
  },
  {
    nombre: 'por hora con cantidad fija',
    tipoDePago: 'jornal',
    concepto: { formaDeCalculo: 'por_hora', valor: '14' },
    cantidad: '44',
    ...sinRebaja,
  },
  {
    nombre: 'por unidad con cantidad fija',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'por_unidad', valor: '20', unidad: 'Quintal' },
    cantidad: '30',
    ...sinRebaja,
  },
  {
    nombre: 'un porcentaje',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'porcentaje', valor: '10', baseDePorcentaje: 'devengado' },
    ...sinRebaja,
  },
  {
    nombre: 'una fórmula',
    tipoDePago: 'mixto',
    concepto: { formaDeCalculo: 'formula', valor: null, formulaTexto: '500' },
    ...sinRebaja,
  },
  {
    nombre: 'una bonificación voluntaria por mes',
    tipoDePago: 'mixto',
    concepto: { naturaleza: 'bonificacion_voluntaria', formaDeCalculo: 'monto_mensual', valor: '3100' },
    calculada: CALCULADA,
    aprobada: 'goce_en_dias_pagados',
    conGoce: 40_000,
  },
  {
    nombre: 'una bonificación voluntaria fija que no se prorratea',
    tipoDePago: 'mixto',
    concepto: { naturaleza: 'bonificacion_voluntaria', formaDeCalculo: 'monto_fijo', valor: '700' },
    calculada: CALCULADA,
    aprobada: 'goce_en_dias_pagados',
    conGoce: 40_000,
  },
];

async function conceptoDeSalario(
  cuenta: CuentaDePrueba,
  indice: number,
  cambios: Record<string, unknown>,
): Promise<string> {
  const respuesta = await cuenta.propietario.post('/api/planilla/conceptos', {
    codigo: `SALARIO_${indice}`,
    nombre: `Salario ${indice}`,
    nombreEnRecibo: null,
    tipo: 'ingreso',
    naturaleza: 'salario_ordinario',
    referenciaDeProductividad: null,
    proporcional: false,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    ordenEnRecibo: 110 + indice,
    imprimir: true,
    activo: true,
    ...cambios,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id;
}

export async function personaDe(
  cuenta: CuentaDePrueba,
  forma: Forma & { indice: number },
): Promise<EscenarioDePlanilla> {
  const salario = forma.tipoDePago === 'sueldo' ? { salarioBase: '4200', unidadDelSalario: 'mes' } : {};
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(600 + forma.indice, { tipoDePago: forma.tipoDePago, ...salario }),
  );
  if (!forma.concepto) return prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  const conceptoId = await conceptoDeSalario(cuenta, forma.indice, forma.concepto);
  const valor = (forma.concepto['valor'] as string | null) ?? null;
  const conceptos = [{ conceptoId, valor, cantidad: forma.cantidad ?? null, consentimientoEn: null }];
  return prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id, ajustes: {}, conceptos } });
}

/** Un goce de `diasHabiles` desde `primerDia`; devuelve `null` si se registra o el código del rechazo. */
export async function registrar(
  cuenta: CuentaDePrueba,
  persona: EscenarioDePlanilla,
  { primerDia, diasHabiles = '3' }: { primerDia: string; diasHabiles?: string },
): Promise<string | null> {
  // El segundo goce de la persona es «partido» y pide motivo.
  const comun = { trabajadorId: persona.trabajadorId, pago: 'planilla', observaciones: 'Pidió partirlas' };
  const goce = { ...comun, primerDia, diasHabiles };
  const respuesta = await cuenta.propietario.post(RUTA, goce);
  if (respuesta.estado === 201) return null;
  return respuesta.cuerpo.error?.codigo ?? String(respuesta.estado);
}

/** La ordinaria de la semana `n` de la persona, con lunes a miércoles anotados si cobra por lo trabajado. */
export async function ordinaria(
  cuenta: CuentaDePrueba,
  persona: EscenarioDePlanilla,
  { forma, n }: { forma: Pick<Forma, 'tipoDePago'>; n: number },
): Promise<string> {
  if (forma.tipoDePago !== 'sueldo') {
    const lunes = Date.parse(semana(n).desde);
    const fechas = [0, 1, 2].map((dia) => new Date(lunes + dia * 86_400_000).toISOString().slice(0, 10));
    const novedades = fechas.map((fecha) => novedadDeDias(persona, fecha));
    const anotadas = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, { novedades });
    expect(anotadas.estado, JSON.stringify(anotadas.cuerpo)).toBeLessThan(300);
  }
  return (await crearPlanillaDeLaSemana(cuenta, persona, n)).id;
}

export const calcular = (cuenta: CuentaDePrueba, planillaId: string) =>
  cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

export async function calcularBien(cuenta: CuentaDePrueba, planillaId: string): Promise<void> {
  const respuesta = await calcular(cuenta, planillaId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

export async function aprobar(contabilidad: ContabilidadDePlanilla, planillaId: string): Promise<void> {
  const respuesta = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}
