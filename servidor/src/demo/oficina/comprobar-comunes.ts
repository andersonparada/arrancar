/** Lo que toda empresa debe cumplir: el banco nunca en negativo, igual a lo que entró y salió, y lo que se debe. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { sumar } from '../comparar.js';
import { saldosPorDia } from '../cuadres.js';
import { movimientos, porPagar, saldoEnLibros } from '../lecturas.js';
import type { Control } from './comprobar-contabilidad.js';

export interface BancoEsperado {
  dia: string;
  banco: number;
  porPagar: number;
}

export async function comprobarBanco(control: Control, { dia, banco, porPagar: deuda }: BancoEsperado): Promise<void> {
  const { cliente, diferencias } = control;
  const saldos = saldosPorDia(await movimientos(cliente));
  diferencias.exigir(
    'el banco queda en negativo algún día',
    saldos.every((saldo) => saldo >= 0),
  );
  const enLibros = sumar(await saldoEnLibros(cliente, dia));
  diferencias.monto('banco en libros hoy', enLibros, banco);
  diferencias.monto('entradas menos salidas del banco', saldos[saldos.length - 1] ?? 0, enLibros);
  diferencias.monto('lo que se debe a proveedores hoy', aCentavos(await porPagar(cliente, dia)), deuda);
}
