/** La hoja de la quesería (10 minutos): lo que hay cargado y lo que se hace en vivo, con sus cifras de ejemplo. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { sumar } from '../comparar.js';
import { CUENTA_DE_LA_QUESERIA } from '../cuentas-datos.js';
import { entrarEn } from '../comunes.js';
import * as leer from '../lecturas.js';
import { AVISO_DE_EJEMPLO, DUENA_DE_LA_QUESERIA, EMPRESA_DE_LA_QUESERIA } from '../queseria/datos.js';
import { planDeLaQueseria } from '../queseria/plan.js';
import { fechaCorta, quetzales } from './formato.js';
import { minutosDeLaQueseria } from './queseria-minutos.js';
import { usuariosDe, type SeccionDeLaHoja } from './seccion.js';

/** Lo que la hoja lee de la quesería recién cargada. */
export async function cifrasDeHoy(duena: ClienteDeDemo, dia: string): Promise<string[]> {
  const filas = await leer.existencias(duena, dia);
  const hay = (codigo: string) => Number(filas.find((f) => f.celdas.codigo === codigo)?.celdas.cantidad ?? '0');
  const banco = sumar(await leer.saldoEnLibros(duena, dia));
  const porCobrar = sumar((await leer.porCobrar(duena, dia)).antiguedad);
  return [
    `En el cuarto frío: ${hay('LECHE')} litros de leche, ${hay('QUESO')} libras de queso y ${hay('CREMA')} de crema.`,
    `Banco: ${quetzales(banco)}. Le deben ${quetzales(porCobrar)} y debe ${quetzales(aCentavos(await leer.porPagar(duena, dia)))}.`,
  ];
}

/** Lo que se dice de la quesería sin mirar la base. */
export function aManoDeLaQueseria(calendario: CalendarioDeLaDemo): string[] {
  const { fechaDeInicio, tinas } = planDeLaQueseria(calendario);
  return [
    `Todo lo de la quesería son ${AVISO_DE_EJEMPLO}: dígalo al empezar.`,
    `Trae ${tinas.length} tinas anotadas desde el ${fechaCorta(tinas[0]!.fecha)}. El mes que empezó el ${fechaCorta(fechaDeInicio)} está cerrado.`,
    ...(calendario.conCarniceria
      ? [
          'La dueña trabaja sola: la guía de Inicio propone crear usuarios, y no hace falta.',
          `La cuenta tiene también la carnicería: al entrar, en «Empresa activa» elija ${EMPRESA_DE_LA_QUESERIA}.`,
        ]
      : ['La dueña trabaja sola: la guía de Inicio propone crear roles y usuarios, y no hace falta.']),
    'Los impuestos se dejaron fuera: no hay pagos del 5 %. La factura se emite aparte mientras se conecta el certificador.',
    'Sirve cualquier día: sus cuatro semanas terminan el día anterior al de la carga.',
  ];
}

export async function seccionDeLaQueseria(
  duena: ClienteDeDemo,
  calendario: CalendarioDeLaDemo,
): Promise<SeccionDeLaHoja> {
  await entrarEn(duena, EMPRESA_DE_LA_QUESERIA);
  return {
    titulo: `Quesería (10 minutos) · ${AVISO_DE_EJEMPLO}`,
    usuarios: usuariosDe(CUENTA_DE_LA_QUESERIA),
    minutos: minutosDeLaQueseria(await cifrasDeHoy(duena, calendario.dia), DUENA_DE_LA_QUESERIA),
    aMano: aManoDeLaQueseria(calendario),
  };
}
