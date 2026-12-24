/** Lo que se enseña si preguntan cómo se paga la planilla: retiro de efectivo y reparto, por las rutas de pantalla. */
import type { ClienteDeDemo } from '../cliente.js';
import { recibosDe, RUTA } from '../finca/planillas.js';

export const PLANILLAS = RUTA;

interface Pago {
  planillaId: string;
  monto: string;
  fecha: string;
}

/** @returns el estado en que queda la planilla. */
export async function pagarEnEfectivo(duena: ClienteDeDemo, { planillaId, monto, fecha }: Pago): Promise<string> {
  const { usuario } = await duena.get<{ usuario: { id: string } }>('/api/sesion');
  const [cuenta] = await duena.get<{ id: string }[]>('/api/bancos/cuentas-bancarias');
  const retiro = await duena.post<{ id: string }>('/api/planilla/retiros', {
    ...{ forma: 'nota_de_debito', cuentaBancariaId: cuenta!.id, monto, fecha, custodioUsuarioId: usuario.id },
  });
  const recibos = await recibosDe(duena, planillaId);
  await duena.post(`/api/planilla/retiros/${retiro.id}/repartir`, { reciboIds: recibos.map(({ id }) => id), fecha });
  const planillas = await duena.get<{ id: string; estado: string }[]>(RUTA);
  return planillas.find(({ id }) => id === planillaId)!.estado;
}
