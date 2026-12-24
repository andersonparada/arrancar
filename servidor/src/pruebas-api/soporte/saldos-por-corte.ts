import { expect } from 'vitest';
import { consultar, HOY } from './escenario-de-documentos.js';

/** Los cortes que se comparan: el cierre de enero, el de febrero y hoy. */
export const CORTES = ['2026-01-31', '2026-02-28', HOY];

/** El saldo de la cuenta bancaria según Bancos a esa fecha, en centavos. */
export async function saldoEnBancosAl(cuentaBancariaId: string, corte: string): Promise<number> {
  const [fila] = await consultar<{ saldo: string }>(
    `select coalesce(sum(round(case when tipo = 'credito' then monto else -monto end * 100)), 0)::text as saldo
       from bancos.movimientos where cuenta_bancaria_id = $1 and anulado_en is null and fecha <= $2`,
    [cuentaBancariaId, corte],
  );
  return Number(fila!.saldo);
}

/** Debe menos Haber de la cuenta contable a esa fecha, en centavos. */
export async function saldoEnElMayorAl(cuentaId: string, corte: string): Promise<number> {
  const [fila] = await consultar<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $2`,
    [cuentaId, corte],
  );
  return Number(fila!.saldo);
}

interface CuentasQueSeComparan {
  cuentaBancariaId: string;
  banco: string;
  /** El efectivo en poder del custodio: debe quedar en cero en cada corte. */
  efectivo?: string;
  /** Los cortes que se comparan; por omisión `CORTES`. */
  cortes?: string[];
}

async function fotoAl(cuentas: CuentasQueSeComparan, corte: string) {
  return {
    bancos: await saldoEnBancosAl(cuentas.cuentaBancariaId, corte),
    mayor: await saldoEnElMayorAl(cuentas.banco, corte),
    efectivo: cuentas.efectivo ? await saldoEnElMayorAl(cuentas.efectivo, corte) : 0,
  };
}

/** Toma los saldos antes del escenario y devuelve quién comprueba después que Bancos y el Mayor cambiaron igual. */
export async function fotografiarCortes(cuentas: CuentasQueSeComparan) {
  const { cortes = CORTES } = cuentas;
  const antes = await Promise.all(cortes.map((corte) => fotoAl(cuentas, corte)));
  return async () => {
    const despues = await Promise.all(cortes.map((corte) => fotoAl(cuentas, corte)));
    const cambios = despues.map((foto, indice) => ({
      corte: cortes[indice],
      bancos: foto.bancos - antes[indice]!.bancos,
      mayor: foto.mayor - antes[indice]!.mayor,
      efectivo: foto.efectivo - antes[indice]!.efectivo,
    }));
    for (const { corte, bancos, mayor, efectivo } of cambios) {
      expect({ corte, mayor, efectivo }).toEqual({ corte, mayor: bancos, efectivo: 0 });
    }
    return cambios;
  };
}
