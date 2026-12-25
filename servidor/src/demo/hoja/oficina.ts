/** La hoja de la oficina contable: qué abrir en cada minuto de su guion, con las cifras leídas. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { sumar } from '../comparar.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { saldoEnLibros } from '../lecturas.js';
import { empresasDeLaOficina } from '../oficina/cargar.js';
import { CONTADORA, EMPRESA_A, EMPRESA_B, EMPRESA_C } from '../oficina/datos.js';
import { activar } from '../oficina/empresa.js';
import { planDeLaOficina } from '../oficina/plan.js';
import { aManoDeLaOficina } from './oficina-a-mano.js';
import * as leer from './oficina-cifras.js';
import { minutosDeLaOficina, type CifrasDeLaOficina } from './oficina-minutos.js';
import { ventasDeA } from './oficina-ventas.js';
import { usuariosDe, type SeccionDeLaHoja } from './seccion.js';

async function cifrasDe(contadora: ClienteDeDemo, calendario: CalendarioDeLaDemo): Promise<CifrasDeLaOficina> {
  const empresas = await empresasDeLaOficina(contadora);
  const enLaEmpresa = (nombre: string) => activar(contadora, empresas.get(nombre)!.id);
  const planA = planDeLaOficina(calendario, EMPRESA_A);
  const { mes, hasta: corte } = planA.meses[planA.meses.length - 1]!;
  await enLaEmpresa(EMPRESA_B.nombre);
  const planB = planDeLaOficina(calendario, EMPRESA_B);
  const b = await leer.cierreDe(contadora, planB);
  await enLaEmpresa(EMPRESA_C.nombre);
  const bancoDeC = sumar(await saldoEnLibros(contadora, calendario.dia));
  await enLaEmpresa(EMPRESA_A.nombre);
  return {
    ...{ mes, corte, b, bancoDeC, inicio: planA.fechaDeInicio, inicioDeB: planB.fechaDeInicio, dia: calendario.dia },
    impuestos: await leer.impuestosDelMes(contadora, mes),
    revision: await leer.revisionDeA(contadora, planA),
    ventas: await ventasDeA(contadora, planA),
    a: await leer.cierreDe(contadora, planA),
  };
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
    minutos: minutosDeLaOficina(cifras),
    aMano: aManoDeLaOficina(cifras),
  };
}
