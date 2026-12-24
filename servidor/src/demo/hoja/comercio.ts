/** La hoja del comercio: sus cifras se leen con su propietario. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { CAJERA_DEL_COMERCIO, DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import { planDelComercio, type PlanDelComercio } from '../comercio/plan.js';
import { sumar } from '../comparar.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import * as leer from '../lecturas.js';
import { fechaCorta, quetzales } from './formato.js';
import { usuariosDe, type Minuto, type SeccionDeLaHoja } from './seccion.js';

interface Cifras {
  porCobrar: string[];
  margenes: string[];
  cemento: string;
  otras: string[];
}

interface Producto {
  producto: string;
  margen: string;
}

async function margenesDe(dueno: ClienteDeDemo, { fechaDeInicio, dia }: PlanDelComercio): Promise<Producto[]> {
  const { secciones } = await leer.reporteDeVentas(dueno, `ventas-por-producto?desde=${fechaDeInicio}&hasta=${dia}`);
  return (secciones[0]?.filas ?? []) as unknown as Producto[];
}

async function deudores(dueno: ClienteDeDemo, dia: string): Promise<string[]> {
  const { filas } = await dueno.get<{ filas: { clienteNombre: string; porCobrar: string }[] }>(
    `/api/cuentas-por-cobrar/reportes/saldos-por-cliente?corte=${dia}`,
  );
  const total = sumar(filas.map(({ porCobrar }) => porCobrar));
  return [
    `Por cobrar: ${quetzales(total)}`,
    ...filas.map(({ clienteNombre, porCobrar }) => `${clienteNombre}: ${quetzales(aCentavos(porCobrar))}`),
  ];
}

async function otrasCifras(dueno: ClienteDeDemo, plan: PlanDelComercio): Promise<string[]> {
  const contado = await leer.contadoDelPeriodo(dueno, plan.fechaDeInicio, plan.dia);
  const banco = sumar(await leer.saldoEnLibros(dueno, plan.dia));
  const existencias = await leer.existencias(dueno, plan.dia);
  const total = existencias.find(({ celdas }) => celdas.articulo === 'Total general');
  return [
    `Banco: ${quetzales(banco)}; dinero guardado sin depositar: ${quetzales(aCentavos(contado.porDepositar))}.`,
    `Por pagar a proveedores: ${quetzales(aCentavos(await leer.porPagar(dueno, plan.dia)))}.`,
    `Existencia en bodega: ${quetzales(aCentavos(total?.celdas.valor ?? '0'))}.`,
    'El banco no es dinero libre: los impuestos del comercio se dejaron fuera de la demo.',
  ];
}

async function cifrasDe(dueno: ClienteDeDemo, plan: PlanDelComercio): Promise<Cifras> {
  const productos = await margenesDe(dueno, plan);
  const escrito = ({ producto, margen }: Producto) => `${producto}: ${quetzales(aCentavos(margen))}`;
  const cemento = productos.find(({ producto }) => producto.startsWith('Cemento'))!;
  return {
    porCobrar: await deudores(dueno, plan.dia),
    margenes: productos.map(escrito),
    cemento: `El cemento deja ${quetzales(aCentavos(cemento.margen))}`,
    otras: await otrasCifras(dueno, plan),
  };
}

function minutosDe(cifras: Cifras, { fechaDeInicio, dia }: PlanDelComercio): Minuto[] {
  const [dueno, cajera] = [DUENO_DEL_COMERCIO, CAJERA_DEL_COMERCIO];
  const periodo = `del ${fechaCorta(fechaDeInicio)} al ${fechaCorta(dia)}`;
  return [
    { minutos: '0–1', usuario: dueno, abrir: 'Inicio' },
    { minutos: '1–6', usuario: cajera, abrir: 'Abrir turno y Mostrador: una venta con vuelto' },
    { minutos: '6–8', usuario: dueno, abrir: 'Kardex del artículo vendido' },
    { minutos: '8–11', usuario: dueno, abrir: 'Por cobrar y Antigüedad de saldos', cifras: cifras.porCobrar },
    { minutos: '11–14', usuario: dueno, abrir: 'Compra, recepción y Por pagar' },
    {
      minutos: '14–16',
      usuario: dueno,
      abrir: `Ventas por producto, ${periodo}`,
      cifras: [cifras.cemento, ...cifras.margenes],
    },
    { minutos: '16–17', usuario: cajera, abrir: 'Cierre de caja: conteo y diferencia' },
  ];
}

export async function seccionDelComercio(
  dueno: ClienteDeDemo,
  calendario: CalendarioDeLaDemo,
): Promise<SeccionDeLaHoja> {
  const plan = planDelComercio(calendario);
  const cifras = await cifrasDe(dueno, plan);
  const cuenta = CUENTAS_DE_DEMO.find(({ propietario }) => propietario.usuario === DUENO_DEL_COMERCIO)!;
  return {
    titulo: 'Comercio (17 minutos)',
    usuarios: usuariosDe(cuenta),
    minutos: minutosDe(cifras, plan),
    aMano: cifras.otras,
  };
}
