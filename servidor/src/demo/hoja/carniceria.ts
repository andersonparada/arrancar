/** La hoja de la carnicería (10 minutos): lo que hay cargado y lo que se hace en vivo, con sus cifras de ejemplo. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { sumar } from '../comparar.js';
import { CUENTA_DE_LACTEOS_Y_CARNES } from '../cuentas-datos.js';
import * as leer from '../lecturas.js';
import { AVISO_DE_EJEMPLO, AVISO_DEL_DICTAMEN } from '../carniceria/datos.js';
import { planDeLaCarniceria } from '../carniceria/plan.js';
import { minutosDeLaCarniceria, type HayEnBodega } from './carniceria-minutos.js';
import { fechaCorta, quetzales } from './formato.js';
import { menu } from './pantallas.js';
import { usuariosDe, type SeccionDeLaHoja } from './seccion.js';

const USUARIOS_DE_LA_CARNICERIA = 3;

/** Lo que la hoja lee de la carnicería recién cargada. */
async function cifrasDeHoy(dueno: ClienteDeDemo, dia: string): Promise<{ hay: HayEnBodega; cifras: string[] }> {
  const filas = await leer.existencias(dueno, dia);
  const hay: HayEnBodega = (codigo) => Number(filas.find((f) => f.celdas.codigo === codigo)?.celdas.cantidad ?? '0');
  const banco = sumar(await leer.saldoEnLibros(dueno, dia));
  const porCobrar = sumar((await leer.porCobrar(dueno, dia)).antiguedad);
  const porPagar = aCentavos(await leer.porPagar(dueno, dia));
  return {
    hay,
    cifras: [
      `En el cuarto frío: ${hay('CANAL-RES')} libras de canal de res y ${hay('TOCINO')} de tocino.`,
      `Banco: ${quetzales(banco)}. Le deben ${quetzales(porCobrar)} y debe ${quetzales(porPagar)}.`,
    ],
  };
}

/** Lo que se dice de la carnicería sin mirar la base. */
export function aManoDeLaCarniceria(calendario: CalendarioDeLaDemo): string[] {
  const { fechaDeInicio, semanas } = planDeLaCarniceria(calendario);
  return [
    `Todo lo de la carnicería son ${AVISO_DE_EJEMPLO}: dígalo al empezar.`,
    `${AVISO_DEL_DICTAMEN}. Se ve en ${menu('mermas')}; cada carnicería consigue el suyo y consulta a su contador.`,
    `Trae dos canales de res y una de cerdo desde el ${fechaCorta(semanas[0]!.primero)} y dos conteos de vitrina. El mes que empezó el ${fechaCorta(fechaDeInicio)} está cerrado.`,
    'Los impuestos se dejaron fuera: no hay pagos de IVA ni de ISR. La factura se emite aparte mientras se conecta el certificador.',
  ];
}

export async function seccionDeLaCarniceria(
  dueno: ClienteDeDemo,
  calendario: CalendarioDeLaDemo,
): Promise<SeccionDeLaHoja> {
  const { hay, cifras } = await cifrasDeHoy(dueno, calendario.dia);
  return {
    titulo: `Carnicería (10 minutos) · ${AVISO_DE_EJEMPLO}`,
    usuarios: usuariosDe(CUENTA_DE_LACTEOS_Y_CARNES).slice(-USUARIOS_DE_LA_CARNICERIA),
    minutos: minutosDeLaCarniceria({ hay, cifras }),
    aMano: aManoDeLaCarniceria(calendario),
  };
}
