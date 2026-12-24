/** La hoja de la oficina contable: qué abrir en cada minuto de su guion, con las cifras leídas. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { empresasDeLaOficina } from '../oficina/cargar.js';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { RECIBIDOS } from '../oficina/bandeja.js';
import { AUXILIAR, CONTADORA, EMPRESA_A, EMPRESA_B, EMPRESA_C, RETENCION_DEL_ALQUILER } from '../oficina/datos.js';
import { activar } from '../oficina/empresa.js';
import { planDeLaOficina } from '../oficina/plan.js';
import { saldoEnLibros } from '../lecturas.js';
import { sumar } from '../comparar.js';
import { fechaCorta, nombreDelMes, quetzales } from './formato.js';
import * as leer from './oficina-cifras.js';
import { usuariosDe, type Minuto, type SeccionDeLaHoja } from './seccion.js';

interface Cifras {
  mes: string;
  /** La fecha de inicio de la empresa A. */
  inicio: string;
  /** El último día del último mes cargado. */
  corte: string;
  impuestos: leer.ImpuestosDelMes;
  revision: leer.RevisionDeA;
  a: leer.CierreDeEmpresa;
  b: leer.CierreDeEmpresa;
  bancoDeC: number;
}

async function cifrasDe(contadora: ClienteDeDemo, calendario: CalendarioDeLaDemo): Promise<Cifras> {
  const empresas = await empresasDeLaOficina(contadora);
  const enLaEmpresa = (nombre: string) => activar(contadora, empresas.get(nombre)!.id);
  const planA = planDeLaOficina(calendario, EMPRESA_A);
  const { mes, hasta: corte } = planA.meses[planA.meses.length - 1]!;
  await enLaEmpresa(EMPRESA_B.nombre);
  const b = await leer.cierreDe(contadora, planDeLaOficina(calendario, EMPRESA_B));
  await enLaEmpresa(EMPRESA_C.nombre);
  const bancoDeC = sumar(await saldoEnLibros(contadora, calendario.dia));
  await enLaEmpresa(EMPRESA_A.nombre);
  return {
    ...{ mes, corte, b, bancoDeC, inicio: planA.fechaDeInicio },
    impuestos: await leer.impuestosDelMes(contadora, mes),
    revision: await leer.revisionDeA(contadora, planA),
    a: await leer.cierreDe(contadora, planA),
  };
}

function minutoDeLaBandeja({ dteSinRegistrar }: leer.RevisionDeA): Minuto {
  return {
    ...{ minutos: '2–5', usuario: CONTADORA, abrir: 'A: bandeja de la SAT, registrar el documento del arrendante' },
    cifras: [
      `${dteSinRegistrar} documentos sin registrar`,
      ...documentoDelArrendante(),
      'Su partida: botón «Ver partida» en la ficha del documento registrado',
    ],
  };
}

function minutosDeImpuestos({ mes, impuestos, revision }: Cifras): Minuto[] {
  const usuario = CONTADORA;
  const delMes = nombreDelMes(mes);
  return [
    { minutos: '0–2', usuario, abrir: 'Cambio de empresa y accesos', cifras: ['Tres clientes: A, B y C'] },
    minutoDeLaBandeja(revision),
    {
      ...{ minutos: '5–8', usuario, abrir: `A: Libros de compras y ventas y SAT-2237 de ${delMes}` },
      cifras: [`IVA por pagar ${quetzales(impuestos.iva)}`],
    },
    {
      ...{ minutos: '8–10', usuario, abrir: `A: Retenciones e ISR mensual de ${delMes}` },
      cifras: [`Retención ${quetzales(impuestos.retenciones)}`, `ISR ${quetzales(impuestos.isr)}`],
    },
    {
      ...{ minutos: '10–12', usuario, abrir: `A: Planilla de ${delMes}: recibos y, en la misma ficha, «Ver partida»` },
      cifras: [`Líquido ${quetzales(revision.planilla)}`],
    },
    { minutos: '12–14', usuario, abrir: 'A: las tres partidas de ventas del mes' },
  ];
}

/** Lo que suma el documento que se registra en vivo: el alquiler, con su IVA y su retención. */
function documentoDelArrendante(): string[] {
  const { total, iva } = RECIBIDOS.find(({ proveedor }) => proveedor === 'arrendante')!;
  return [
    `El del arrendante: ${quetzales(total)}; IVA ${quetzales(iva)}; retención ${quetzales(RETENCION_DEL_ALQUILER)}; por pagar ${quetzales(total - RETENCION_DEL_ALQUILER)}`,
  ];
}

function cifrasDelBalance({ a, corte, inicio }: Cifras): string[] {
  const { total, iva } = RECIBIDOS.find(({ proveedor }) => proveedor === 'arrendante')!;
  return [
    `Balance general: poner fecha de corte ${fechaCorta(corte)} (abre con la de hoy)`,
    `Estado de resultados: poner del ${fechaCorta(inicio)} al ${fechaCorta(corte)} (abre del 1 de enero a hoy)`,
    `Con ese corte: resultado ${quetzales(a.resultado)}, patrimonio ${quetzales(a.patrimonio)}; el documento registrado en vivo no los cambia`,
    `Con la fecha de hoy: patrimonio ${quetzales(a.patrimonioHoy)} antes de registrarlo y ${quetzales(a.patrimonioHoy - (total - iva))} después`,
  ];
}

function cifrasDeLasCuadraturas({ corte, revision }: Cifras): string[] {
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

function minutosDeCierre(cifras: Cifras): Minuto[] {
  const { mes, b, bancoDeC } = cifras;
  const usuario = CONTADORA;
  const delMes = nombreDelMes(mes);
  return [
    {
      ...{ minutos: '14–16', usuario, abrir: `A: Cuadraturas y revisión de ${delMes}` },
      cifras: cifrasDeLasCuadraturas(cifras),
    },
    {
      ...{ minutos: '16–18', usuario, abrir: 'A: Balance general, estado de resultados e impresión de libros' },
      cifras: cifrasDelBalance(cifras),
    },
    { minutos: '18–19', usuario, abrir: `A: cerrar ${delMes} (el mes, no el ejercicio)` },
    {
      ...{ minutos: '19–20', usuario, abrir: 'B y C' },
      cifras: [
        `B: banco ${quetzales(b.banco)}, resultado ${quetzales(b.resultado)}, patrimonio ${quetzales(b.patrimonio)}`,
        `C: banco ${quetzales(bancoDeC)}, solo libros`,
      ],
    },
  ];
}

export async function seccionDeLaOficina(
  contadora: ClienteDeDemo,
  calendario: CalendarioDeLaDemo,
): Promise<SeccionDeLaHoja> {
  const cifras = await cifrasDe(contadora, calendario);
  const cuenta = CUENTAS_DE_DEMO.find(({ propietario }) => propietario.usuario === CONTADORA)!;
  return {
    titulo: 'Oficina contable (20 minutos)',
    usuarios: usuariosDe(cuenta),
    minutos: [...minutosDeImpuestos(cifras), ...minutosDeCierre(cifras)],
    aMano: [
      `\`${AUXILIAR}\` solo entra a las empresas que se le dieron.`,
      `Banco de A al ${fechaCorta(calendario.dia)}: ${quetzales(cifras.a.banco)}.`,
      `Firmas del balance: ${cifras.revision.firmantes.representante} y ${cifras.revision.firmantes.contador}.`,
      'Si preguntan por la impresión de libros: «El programa le recuerda lo que falta».',
      'En B y C no se abre Planilla ni los formularios que no aplican: los módulos se activan por cuenta.',
    ],
  };
}
