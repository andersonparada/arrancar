import { sql } from 'drizzle-orm';
import '../../core/contratos/cuentas-por-pagar.contratos.js';
import type { CambioDeVariable } from '../../core/modulos-sistema/definicion-modulo.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ComprasSinPagar, CuentasPorPagarConPendientes } from '../dominio/errores-de-pagos.js';
import { comprasConSaldo } from './persistencia/compras-con-saldo.sql.js';

/** Encender: Cuentas por pagar (aunque su módulo esté apagado) no puede tener nada abierto en la empresa. */
async function exigirSinPendientesEnCuentasPorPagar(): Promise<void> {
  const respuestas = await mediador.preguntarATodosLosInstalados(
    { ...contextoEnCurso(), esSuperacceso: true },
    'cuentas-por-pagar.abiertos_de_la_empresa',
    null,
  );
  const abiertos = respuestas.reduce((suma, { respuesta }) => suma + respuesta.abiertos, 0);
  if (abiertos > 0) throw new CuentasPorPagarConPendientes(abiertos);
}

/** Apagar: las compras sin pagar se quedarían sin dónde saldarse. */
async function exigirSinComprasPorPagar(): Promise<void> {
  const { rows } = await transaccionEnCurso().execute(sql`
    with ${comprasConSaldo()}
    select count(*)::int as facturas from compras where estado = 'vigente' and saldo > 0`);
  const facturas = (rows[0] as { facturas: number }).facturas;
  if (facturas > 0) throw new ComprasSinPagar(facturas);
}

/** Lo que impide encender o apagar «Compras ya pagadas»; corre en la transacción del cambio. */
export async function alCambiarLasComprasPagadas({ valorAnterior, valorNuevo }: CambioDeVariable): Promise<void> {
  if (valorAnterior === valorNuevo) return;
  await (valorNuevo === true ? exigirSinPendientesEnCuentasPorPagar() : exigirSinComprasPorPagar());
}
