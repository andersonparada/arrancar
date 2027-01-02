import { sql } from 'drizzle-orm';
import '../../core/contratos/cuentas-por-pagar.contratos.js';
import type { CambioDeVariable } from '../../core/modulos-sistema/definicion-modulo.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ComprasSinPagar, CuentasPorPagarConPendientes, NotasDePagoSinLigar } from '../dominio/errores-de-pagos.js';
import { conPagoEnCuentasPorPagar } from './pagos-en-cuentas-por-pagar.js';
import { notasDePagoSinLigarEnElLibro } from './persistencia/notas-de-pago-sin-ligar.sql.js';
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

/**
 * Apagar: una nota «Pago a proveedores» que no paga nada quedaría marcada para Cuentas por pagar sin que nadie diga qué
 * factura pagó. Sin Bancos no se revisa: no hay dónde ligarla ni reclasificarla.
 */
async function exigirSinNotasSinLigar(): Promise<void> {
  const operador = { ...contextoEnCurso(), esSuperacceso: true };
  const activos = await new ModulosActivosDeLaCuentaEnRegistro().activosPara(operador.cuentaId);
  if (!activos.has('bancos')) return;
  const ids = await notasDePagoSinLigarEnElLibro();
  const enCuentasPorPagar = await conPagoEnCuentasPorPagar(operador, ids);
  const sinLigar = ids.filter((id) => !enCuentasPorPagar.has(id)).length;
  if (sinLigar > 0) throw new NotasDePagoSinLigar(sinLigar);
}

/** Lo que impide encender o apagar «Compras ya pagadas»; corre en la transacción del cambio. */
export async function alCambiarLasComprasPagadas({ valorAnterior, valorNuevo }: CambioDeVariable): Promise<void> {
  if (valorAnterior === valorNuevo) return;
  if (valorNuevo === true) return exigirSinPendientesEnCuentasPorPagar();
  await exigirSinComprasPorPagar();
  await exigirSinNotasSinLigar();
}
