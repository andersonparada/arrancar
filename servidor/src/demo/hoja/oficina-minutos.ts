/** Los minutos del guion de la oficina contable, con cada empresa por su nombre y cada cifra con su fecha. Puro. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { RECIBIDOS } from '../oficina/bandeja.js';
import { CONTADORA, EMPRESA_A, EMPRESA_B, EMPRESA_C, RETENCION_DEL_ALQUILER } from '../oficina/datos.js';
import { fechaCorta, nombreDelMes, quetzales } from './formato.js';
import type * as leer from './oficina-cifras.js';
import type { Minuto } from './seccion.js';

/** `Mantenimientos Jocotal, S.A. (A)`: el selector las ordena por nombre, no por letra. */
export const conLetra = ({ nombre, clave }: { nombre: string; clave: string }): string =>
  `${nombre.replace(' (ejemplo)', '')} (${clave})`;

export interface CifrasDeLaOficina {
  mes: string;
  /** La fecha de inicio de la empresa A. */
  inicio: string;
  /** El último día del último mes cargado. */
  corte: string;
  impuestos: leer.ImpuestosDelMes;
  revision: leer.RevisionDeA;
  a: leer.CierreDeEmpresa;
  b: leer.CierreDeEmpresa;
  /** La fecha de inicio de la empresa B. */
  inicioDeB: string;
  /** El día de la demo: el de los saldos de banco. */
  dia: string;
  bancoDeC: number;
}

function minutoDeLaBandeja({ dteSinRegistrar }: leer.RevisionDeA): Minuto {
  return {
    ...{
      minutos: '2–5',
      usuario: CONTADORA,
      abrir: `${conLetra(EMPRESA_A)}: bandeja de la SAT, registrar el documento del arrendante`,
    },
    cifras: [
      `${dteSinRegistrar} documentos sin registrar`,
      ...documentoDelArrendante(),
      'Su partida: botón «Ver partida» en la ficha del documento registrado',
    ],
  };
}

/** «Planilla del período» abre en la más reciente, que puede ser la complementaria del aguinaldo: se elige. */
function minutoDeLaPlanilla({ mes, revision }: CifrasDeLaOficina): Minuto {
  const { numeroDePlanilla, planilla } = revision;
  return {
    ...{ minutos: '10–12', usuario: CONTADORA },
    abrir: `${conLetra(EMPRESA_A)}: Planillas, ${numeroDePlanilla} · Ordinaria de ${nombreDelMes(mes)}: recibos y, en la misma ficha, «Ver partida»`,
    cifras: [
      `En «Planilla del período» elija la ordinaria ${numeroDePlanilla}, no la complementaria`,
      `Líquido ${quetzales(planilla)}`,
    ],
  };
}

function minutosDeImpuestos(cifras: CifrasDeLaOficina): Minuto[] {
  const { mes, impuestos, revision } = cifras;
  const [usuario, delMes] = [CONTADORA, nombreDelMes(mes)];
  return [
    {
      ...{ minutos: '0–2', usuario, abrir: 'Cambio de empresa y accesos' },
      cifras: [`Tres clientes: ${[EMPRESA_A, EMPRESA_B, EMPRESA_C].map(conLetra).join(', ')}`],
    },
    minutoDeLaBandeja(revision),
    {
      ...{
        minutos: '5–8',
        usuario,
        abrir: `${conLetra(EMPRESA_A)}: Libros de compras y ventas y SAT-2237 de ${delMes}`,
      },
      cifras: [`IVA por pagar ${quetzales(impuestos.iva)}`],
    },
    {
      ...{ minutos: '8–10', usuario, abrir: `${conLetra(EMPRESA_A)}: Retenciones e ISR mensual de ${delMes}` },
      cifras: [`Retención ${quetzales(impuestos.retenciones)}`, `ISR ${quetzales(impuestos.isr)}`],
    },
    minutoDeLaPlanilla(cifras),
    { minutos: '12–14', usuario, abrir: `${conLetra(EMPRESA_A)}: las tres partidas de ventas del mes` },
  ];
}

/** Lo que suma el documento que se registra en vivo: el alquiler, con su IVA y su retención. */
function documentoDelArrendante(): string[] {
  const { total, iva } = RECIBIDOS.find(({ proveedor }) => proveedor === 'arrendante')!;
  return [
    `El del arrendante: ${quetzales(total)}; IVA ${quetzales(iva)}; retención ${quetzales(RETENCION_DEL_ALQUILER)}; por pagar ${quetzales(total - RETENCION_DEL_ALQUILER)}`,
  ];
}

function cifrasDelBalance({ a, corte, inicio }: CifrasDeLaOficina): string[] {
  const { total, iva } = RECIBIDOS.find(({ proveedor }) => proveedor === 'arrendante')!;
  return [
    `Balance general: poner fecha de corte ${fechaCorta(corte)} (abre con la de hoy)`,
    `Estado de resultados: poner del ${fechaCorta(inicio)} al ${fechaCorta(corte)} (abre del 1 de enero a hoy)`,
    `Con ese corte: resultado ${quetzales(a.resultado)}, patrimonio ${quetzales(a.patrimonio)}; el documento registrado en vivo no los cambia`,
    `Con la fecha de hoy: patrimonio ${quetzales(a.patrimonioHoy)} antes de registrarlo y ${quetzales(a.patrimonioHoy - (total - iva))} después`,
  ];
}

function cifrasDeLasCuadraturas({ corte, revision }: CifrasDeLaOficina): string[] {
  const { diferencias, comparadas } = revision;
  return [
    `Poner corte ${fechaCorta(corte)} (abre con la de hoy)`,
    diferencias === 0 ? 'Diferencia cero' : `${diferencias} diferencias`,
    ...comparadas.map(
      ({ cuenta, auxiliares, mayor }) =>
        `${cuenta}: módulo ${quetzales(aCentavos(auxiliares))}, mayor ${quetzales(aCentavos(mayor))}`,
    ),
  ];
}

/** Cada cifra de B y C con su fecha: las pantallas abren con la de hoy o con el año en curso. */
function deByC({ b, bancoDeC, inicioDeB, corte, dia }: CifrasDeLaOficina): string[] {
  const [hoy, hasta] = [fechaCorta(dia), fechaCorta(corte)];
  return [
    `${conLetra(EMPRESA_B)}: banco al ${hoy} ${quetzales(b.banco)}`,
    `Su resultado del ${fechaCorta(inicioDeB)} al ${hasta}: ${quetzales(b.resultado)}; patrimonio al ${hasta}: ${quetzales(b.patrimonio)}; con la fecha de hoy, ${quetzales(b.patrimonioHoy)}`,
    `${conLetra(EMPRESA_C)}: banco al ${hoy} ${quetzales(bancoDeC)}, solo libros`,
  ];
}

function minutosDeCierre(cifras: CifrasDeLaOficina): Minuto[] {
  const { mes } = cifras;
  const usuario = CONTADORA;
  const delMes = nombreDelMes(mes);
  return [
    {
      ...{ minutos: '14–16', usuario, abrir: `${conLetra(EMPRESA_A)}: Cuadraturas y revisión de ${delMes}` },
      cifras: cifrasDeLasCuadraturas(cifras),
    },
    {
      ...{
        minutos: '16–18',
        usuario,
        abrir: `${conLetra(EMPRESA_A)}: Balance general, estado de resultados e impresión de libros`,
      },
      cifras: cifrasDelBalance(cifras),
    },
    { minutos: '18–19', usuario, abrir: `${conLetra(EMPRESA_A)}: cerrar ${delMes} (el mes, no el ejercicio)` },
    { minutos: '19–20', usuario, abrir: `${conLetra(EMPRESA_B)} y ${conLetra(EMPRESA_C)}`, cifras: deByC(cifras) },
  ];
}

export const minutosDeLaOficina = (cifras: CifrasDeLaOficina): Minuto[] => [
  ...minutosDeImpuestos(cifras),
  ...minutosDeCierre(cifras),
];
