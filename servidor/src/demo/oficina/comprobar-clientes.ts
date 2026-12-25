/** Clientes, persona por persona: cada cobro dice de quién es, así que nada queda «sin tercero» en el auxiliar. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { sumar } from '../comparar.js';
import type { Control } from './comprobar-contabilidad.js';
import { codigoDe } from './nomenclatura.js';
import type { PlanDeLaOficina } from './plan.js';

interface Auxiliar {
  terceros: { nombre: string; debe: string; saldoFinal: string }[];
  sinTercero: { saldoFinal: string } | null;
  saldoDelMayor: string;
}

async function auxiliarDeClientes({ cliente }: Control, plan: PlanDeLaOficina): Promise<Auxiliar> {
  const cuentas = await cliente.get<{ id: string; codigo: string }[]>('/api/contabilidad/cuentas');
  const cuentaId = cuentas.find(({ codigo }) => codigo === codigoDe('Clientes'))!.id;
  const { desde } = plan.meses[0]!;
  const { hasta } = plan.meses[plan.meses.length - 1]!;
  return cliente.get<Auxiliar>(
    `/api/contabilidad/reportes/auxiliar-por-tercero?desde=${desde}&hasta=${hasta}&cuentaId=${cuentaId}`,
  );
}

/** El mayor es `saldo`, todo él repartido entre los clientes. Devuelve el auxiliar para revisar cada uno. */
export async function comprobarClientes(control: Control, plan: PlanDeLaOficina, saldo: number) {
  const auxiliar = await auxiliarDeClientes(control, plan);
  const { diferencias } = control;
  diferencias.monto('Clientes en el mayor según el auxiliar', aCentavos(auxiliar.saldoDelMayor), saldo);
  diferencias.monto('lo de Clientes sin tercero', aCentavos(auxiliar.sinTercero?.saldoFinal ?? '0'), 0);
  diferencias.monto('lo de cada cliente contra el mayor', sumar(auxiliar.terceros.map((t) => t.saldoFinal)), saldo);
  return auxiliar;
}
