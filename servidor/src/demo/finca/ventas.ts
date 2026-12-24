/** Vender como la oficina: por la caja directa; lo de más de 5,000.00 lo autoriza la dueña. */
import { randomUUID } from 'node:crypto';
import { hashDeAutorizacionDeVenta } from '../../modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/hashes-de-venta.js';
import { q } from '../comunes.js';
import { DUENA_DE_LA_FINCA, TOPE_DEL_COBRO_DIRECTO } from './datos.js';
import type { Finca } from './finca.js';
import type { VentaDeLaFinca } from './ventas-plan.js';

const RUTA = '/api/cuentas-por-cobrar';
export const MOTIVO_DE_RETROFECHA = 'Venta anotada después, según el cuaderno del día';

/** La segunda persona escribe su usuario y contraseña en la pantalla de quien vende. */
async function autorizarSobreElTope(finca: Finca, { clave, total }: { clave: string; total: number }) {
  if (total <= TOPE_DEL_COBRO_DIRECTO) return {};
  const cajaId = finca.ventas.cajaDirectaId;
  const operacion = { accion: 'cobro_directo_sobre_tope' as const, cajaId, referencia: clave };
  const { autorizacionId } = await finca.actores.oficina.post<{ autorizacionId: string }>(`${RUTA}/autorizaciones`, {
    ...{ cajaId, accion: operacion.accion, monto: q(total) },
    ...{ usuario: DUENA_DE_LA_FINCA, contrasena: finca.actores.contrasena },
    hashDeOperacion: hashDeAutorizacionDeVenta({ ...operacion, montoEnCentavos: total }),
  });
  return { autorizacionDeCobroDirectoId: autorizacionId };
}

/** El lote es la siembra de la que salió. */
const SIEMBRA_DE: Readonly<Record<VentaDeLaFinca['codigo'], string>> = { MAIZ: 'M-1', SILO: 'S-1', PAP: 'P-1' };

async function loteDe(finca: Finca, codigo: VentaDeLaFinca['codigo']): Promise<string> {
  const lotes = await finca.actores.oficina.get<{ id: string; codigo: string }[]>(
    `/api/inventarios/articulos/${finca.articulos.get(codigo)}/lotes`,
  );
  return lotes.find((lote) => lote.codigo === SIEMBRA_DE[codigo])!.id;
}

export async function vender(finca: Finca, venta: VentaDeLaFinca): Promise<void> {
  const { ventas, actores } = finca;
  const clave = randomUUID();
  const contado = venta.condicion === 'contado';
  const autorizacion = contado ? await autorizarSobreElTope(finca, { clave, total: venta.total }) : {};
  await actores.oficina.post(`${RUTA}/ventas`, {
    ...{ cajaId: ventas.cajaDirectaId, formaId: ventas.formaId, claveDeIdempotencia: clave },
    ...{ clienteId: ventas.clientes.get(venta.comprador), condicion: venta.condicion },
    lineas: [
      {
        productoId: ventas.productos.get(venta.codigo),
        loteId: await loteDe(finca, venta.codigo),
        cantidad: String(venta.cantidad),
      },
    ],
    pagos: contado ? [{ medioId: ventas.efectivoId, monto: q(venta.total) }] : [],
    ...{ motivoDeControl: 'pendiente_de_fel', fecha: venta.fecha, motivoDeRetrofecha: MOTIVO_DE_RETROFECHA },
    ...autorizacion,
  });
}

export interface CobroDeLaFinca {
  fecha: string;
  comprador: string;
  monto: number;
}

/** Abona por transferencia a lo más viejo que debe ese comprador. */
export async function cobrar(finca: Finca, { fecha, comprador, monto }: CobroDeLaFinca): Promise<void> {
  const clienteId = finca.ventas.clientes.get(comprador);
  const { elementos } = await finca.actores.oficina.get<{ elementos: { id: string; saldo: string }[] }>(
    `${RUTA}/documentos?clienteId=${clienteId}&limite=200`,
  );
  const cargo = elementos.find(({ saldo }) => Number(saldo) > 0)!;
  await finca.actores.oficina.post(`${RUTA}/cobros`, {
    ...{ clienteId, forma: 'deposito', medio: 'transferencia', fecha, cuentaBancariaId: finca.cuentaBancariaId },
    ...{ referencia: `Transferencia del ${fecha}`, monto: q(monto), claveDeIdempotencia: randomUUID() },
    aplicaciones: [{ cargoId: cargo.id, monto: q(monto) }],
  });
}
