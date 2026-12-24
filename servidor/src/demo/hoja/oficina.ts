/** La hoja de la oficina contable: qué abrir en cada minuto de su guion, con las cifras leídas. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { empresasDeLaOficina } from '../oficina/cargar.js';
import { AUXILIAR, CONTADORA, EMPRESA_A, EMPRESA_B, EMPRESA_C } from '../oficina/datos.js';
import { activar } from '../oficina/empresa.js';
import { planDeLaOficina } from '../oficina/plan.js';
import { saldoEnLibros } from '../lecturas.js';
import { sumar } from '../comparar.js';
import { fechaCorta, nombreDelMes, quetzales } from './formato.js';
import * as leer from './oficina-cifras.js';
import { usuariosDe, type Minuto, type SeccionDeLaHoja } from './seccion.js';

interface Cifras {
  mes: string;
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
  const { mes } = planA.meses[planA.meses.length - 1]!;
  await enLaEmpresa(EMPRESA_B.nombre);
  const b = await leer.cierreDe(contadora, planDeLaOficina(calendario, EMPRESA_B));
  await enLaEmpresa(EMPRESA_C.nombre);
  const bancoDeC = sumar(await saldoEnLibros(contadora, calendario.dia));
  await enLaEmpresa(EMPRESA_A.nombre);
  return {
    ...{ mes, b, bancoDeC },
    impuestos: await leer.impuestosDelMes(contadora, mes),
    revision: await leer.revisionDeA(contadora, planA),
    a: await leer.cierreDe(contadora, planA),
  };
}

function minutosDeImpuestos({ mes, impuestos, revision }: Cifras): Minuto[] {
  const usuario = CONTADORA;
  const delMes = nombreDelMes(mes);
  return [
    { minutos: '0–2', usuario, abrir: 'Cambio de empresa y accesos', cifras: ['Tres clientes: A, B y C'] },
    {
      ...{ minutos: '2–5', usuario, abrir: 'A: bandeja de la SAT, registrar el documento del arrendante' },
      cifras: [`${revision.dteSinRegistrar} documentos sin registrar`],
    },
    {
      ...{ minutos: '5–8', usuario, abrir: `A: Libros de compras y ventas y SAT-2237 de ${delMes}` },
      cifras: [`IVA por pagar ${quetzales(impuestos.iva)}`],
    },
    {
      ...{ minutos: '8–10', usuario, abrir: `A: Retenciones e ISR mensual de ${delMes}` },
      cifras: [`Retención ${quetzales(impuestos.retenciones)}`, `ISR ${quetzales(impuestos.isr)}`],
    },
    {
      ...{ minutos: '10–12', usuario, abrir: `A: Planilla de ${delMes}: recibos y su partida` },
      cifras: [`Líquido ${quetzales(revision.planilla)}`],
    },
    { minutos: '12–14', usuario, abrir: 'A: las tres partidas de ventas del mes' },
  ];
}

function minutosDeCierre({ mes, revision, a, b, bancoDeC }: Cifras): Minuto[] {
  const usuario = CONTADORA;
  const delMes = nombreDelMes(mes);
  return [
    {
      ...{ minutos: '14–16', usuario, abrir: `A: Cuadraturas y revisión de ${delMes}` },
      cifras: [revision.diferencias === 0 ? 'Diferencia cero' : `${revision.diferencias} diferencias`],
    },
    {
      ...{ minutos: '16–18', usuario, abrir: 'A: Balance general, estado de resultados e impresión de libros' },
      cifras: [`Resultado ${quetzales(a.resultado)}`, `Patrimonio ${quetzales(a.patrimonio)}`],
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
    ],
  };
}
