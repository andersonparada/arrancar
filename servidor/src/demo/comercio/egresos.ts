/** Sueldos, cuotas y aguinaldo salen como notas de débito: la ferretería no lleva Planilla en Arrancar. */
import { EGRESOS_DEL_MES } from './datos.js';
import { q, type Tienda } from './tienda.js';

const NOMBRES = {
  sueldos: 'Sueldos de dos personas',
  cuotas: 'Cuotas de IGSS, IRTRA e INTECAP',
  aguinaldo: 'Aguinaldo de dos personas',
} as const;

export async function pagarEgreso(
  { actores, cuentaBancariaId, egreso }: Tienda,
  { fecha, clase }: { fecha: string; clase: keyof typeof NOMBRES },
): Promise<void> {
  await actores.dueno.post('/api/bancos/notas', {
    cuentaBancariaId,
    tipo: 'debito',
    fecha,
    monto: q(EGRESOS_DEL_MES[clase]),
    referencia: NOMBRES[clase],
    beneficiario: null,
    observaciones: null,
    conceptoId: egreso[clase],
  });
}
